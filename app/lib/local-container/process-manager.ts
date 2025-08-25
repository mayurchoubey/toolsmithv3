// Local Process Manager
// Handles process spawning and management with WebContainer compatibility

import { spawn, ChildProcess } from 'child_process';
import type { SpawnOptions as NodeSpawnOptions } from 'child_process';
import { EventEmitter } from 'events';
import type { 
  ProcessManager,
  Process,
  SpawnOptions,
  ProcessStatus
} from './types';
import { 
  ProcessError 
} from './errors';
import { logInfo, logError, logDebug, logTime, logTimeEnd } from './logger';
import { PROCESS_LIMITS } from './constants';

export class LocalProcessManager implements ProcessManager {
  private processes: Map<string, LocalProcess> = new Map();
  private projectManager: any; // Will be injected

  constructor(projectManager: any) {
    this.projectManager = projectManager;
  }

  async spawn(command: string, args: string[], options?: SpawnOptions): Promise<Process> {
    logTime('Process spawning', { 
      component: 'ProcessManager', 
      command, 
      args: args.join(' ') 
    });

    try {
      // Check process limits
      if (this.processes.size >= PROCESS_LIMITS.maxConcurrentProcesses) {
        throw new ProcessError(command, args, 
          new Error('Maximum concurrent processes reached'));
      }

      // Build environment variables
      const env = this.buildEnvironment(options?.env);
      
      // Prepare spawn options
      const spawnOptions: NodeSpawnOptions = {
        cwd: options?.cwd || process.cwd(),
        env,
        shell: options?.shell || false,
        stdio: options?.terminal ? 'pipe' : 'pipe'
      };

      // Spawn process
      const childProcess = spawn(command, args, spawnOptions);
      
      // Create LocalProcess wrapper
      const localProcess = new LocalProcess(childProcess, command, args, options);
      
      // Store process reference
      this.processes.set(localProcess.id, localProcess);
      
      // Set up cleanup on process exit
      childProcess.on('exit', () => {
        this.processes.delete(localProcess.id);
      });

      logInfo('Process spawned successfully', { 
        component: 'ProcessManager', 
        command, 
        args: args.join(' '), 
        pid: childProcess.pid 
      });
      
      logTimeEnd('Process spawning', { 
        component: 'ProcessManager', 
        command, 
        args: args.join(' ') 
      });
      
      return localProcess;
      
    } catch (error) {
      logError('Failed to spawn process', { 
        component: 'ProcessManager', 
        command, 
        args: args.join(' ') 
      }, error as Error);
      throw new ProcessError(command, args, error as Error);
    }
  }

  private buildEnvironment(additionalEnv?: Record<string, string>): NodeJS.ProcessEnv {
    const baseEnv = {
      ...process.env,
      ...additionalEnv
    };

    return baseEnv;
  }

  async kill(processId: string, signal?: string): Promise<void> {
    const process = this.processes.get(processId);
    if (!process) {
      throw new ProcessError('kill', [processId], 
        new Error('Process not found'));
    }

    try {
      await process.kill(signal);
      logInfo('Process killed successfully', { 
        component: 'ProcessManager', 
        processId, 
        signal 
      });
    } catch (error) {
      logError('Failed to kill process', { 
        component: 'ProcessManager', 
        processId, 
        signal 
      }, error as Error);
      throw new ProcessError('kill', [processId], error as Error);
    }
  }

  async getProcessStatus(processId: string): Promise<ProcessStatus> {
    const process = this.processes.get(processId);
    if (!process) {
      throw new ProcessError('getProcessStatus', [processId], 
        new Error('Process not found'));
    }

    return process.getStatus();
  }

  async listProcesses(): Promise<Process[]> {
    return Array.from(this.processes.values());
  }

  // Cleanup method
  cleanup(): void {
    // Kill all running processes
    for (const [processId, process] of this.processes) {
      try {
        process.kill('SIGTERM');
      } catch (error) {
        logError('Failed to kill process during cleanup', { 
          component: 'ProcessManager', 
          processId 
        }, error as Error);
      }
    }
    
    this.processes.clear();
    
    logInfo('Process manager cleaned up', { 
      component: 'ProcessManager' 
    });
  }
}

// Local Process implementation
export class LocalProcess extends EventEmitter implements Process {
  public readonly id: string;
  private childProcess: ChildProcess;
  private command: string;
  private args: string[];
  private options?: SpawnOptions;
  private _exitCode: number | null = null;
  private _killed: boolean = false;

  constructor(
    childProcess: ChildProcess, 
    command: string, 
    args: string[], 
    options?: SpawnOptions
  ) {
    super();
    this.id = this.generateProcessId();
    this.childProcess = childProcess;
    this.command = command;
    this.args = args;
    this.options = options;

    this.setupEventHandlers();
  }

  private generateProcessId(): string {
    return `${this.command}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private setupEventHandlers(): void {
    // Handle stdout
    if (this.childProcess.stdout) {
      this.childProcess.stdout.on('data', (data: Buffer) => {
        this.emit('data', data);
      });
    }

    // Handle stderr
    if (this.childProcess.stderr) {
      this.childProcess.stderr.on('data', (data: Buffer) => {
        this.emit('error', data);
      });
    }

    // Handle process exit
    this.childProcess.on('exit', (code: number | null, signal: string | null) => {
      this._exitCode = code;
      this.emit('exit', code);
      this.emit('close', code);
      
      logInfo('Process exited', { 
        component: 'LocalProcess', 
        command: this.command, 
        args: this.args.join(' '), 
        code, 
        signal 
      });
    });

    // Handle process error
    this.childProcess.on('error', (error: Error) => {
      this.emit('error', error);
      
      logError('Process error', { 
        component: 'LocalProcess', 
        command: this.command, 
        args: this.args.join(' ') 
      }, error);
    });
  }

  get pid(): number {
    return this.childProcess.pid || 0;
  }

  get exitCode(): number | null {
    return this._exitCode;
  }

  kill(signal?: string): void {
    try {
      this._killed = true;
      this.childProcess.kill(signal as any);
      
      logInfo('Process killed', { 
        component: 'LocalProcess', 
        command: this.command, 
        args: this.args.join(' '), 
        signal 
      });
    } catch (error) {
      logError('Failed to kill process', { 
        component: 'LocalProcess', 
        command: this.command, 
        args: this.args.join(' ') 
      }, error as Error);
      throw error;
    }
  }

  write(data: string): void {
    if (this.childProcess.stdin) {
      this.childProcess.stdin.write(data);
    } else {
      throw new ProcessError(this.command, this.args, 
        new Error('Process stdin not available'));
    }
  }

  resize(cols: number, rows: number): void {
    // For terminal processes, resize the TTY
    if (this.options?.terminal && this.childProcess.stdout) {
      // Note: This is a simplified implementation
      // In a real implementation, you'd need to handle TTY resizing properly
      logDebug('Terminal resize requested', { 
        component: 'LocalProcess', 
        cols, 
        rows 
      });
    }
  }

  getStatus(): ProcessStatus {
    return {
      pid: this.pid,
      exitCode: this._exitCode,
      killed: this._killed,
      running: this.childProcess.exitCode === null && !this._killed
    };
  }

  // Override EventEmitter methods for better typing
  on(event: string, listener: Function): this {
    super.on(event, listener as any);
    return this;
  }

  off(event: string, listener: Function): this {
    super.off(event, listener as any);
    return this;
  }
}
