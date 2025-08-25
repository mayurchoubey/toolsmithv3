// Type definitions for Local Container
// These types maintain 100% compatibility with WebContainer interfaces

import { EventEmitter } from 'events';

// Core WebContainer-compatible interfaces
export interface ContainerConfig {
  coep?: 'credentialless';
  workdirName?: string;
  forwardPreviewErrors?: boolean;
}

export interface BootOptions {
  coep?: 'credentialless';
  workdirName?: string;
  forwardPreviewErrors?: boolean;
}

export interface SpawnOptions {
  cwd?: string;
  env?: Record<string, string>;
  shell?: boolean;
  terminal?: boolean;
  stdio?: 'pipe' | 'inherit' | 'ignore' | Array<any>;
}

export interface WatchOptions {
  persistent?: boolean;
  recursive?: boolean;
  encoding?: string;
}

export interface WatchPatterns {
  include: string[];
  exclude: string[];
}

export interface FileWatcher {
  close(): void;
  on(event: string, listener: Function): this;
  off(event: string, listener: Function): this;
}

export interface ProcessStatus {
  pid: number;
  exitCode: number | null;
  killed: boolean;
  running: boolean;
}

export interface ResourceUsage {
  memory: number;
  cpu: number;
  disk: number;
}

// Local Container specific interfaces
export interface ProjectEnvironment {
  id: string;
  rootPath: string;
  workingDir: string;
  env: Record<string, string>;
  dependencies: DependencyInfo;
  createdAt: Date;
  status: 'created' | 'running' | 'stopped' | 'destroyed';
}

export interface DependencyInfo {
  node: NodeDependencies;
  python: PythonDependencies;
  global: GlobalDependencies;
}

export interface NodeDependencies {
  packages: Record<string, string>;
  scripts: Record<string, string>;
  engines: Record<string, string>;
}

export interface PythonDependencies {
  packages: string[];
  version: string;
  virtualEnv: string;
}

export interface GlobalDependencies {
  tools: string[];
  version: string;
}

export interface PortInfo {
  port: number;
  projectId: string;
  service: string;
  status: 'allocated' | 'in-use' | 'released';
  allocatedAt: Date;
}

export interface FileChangeEvent {
  type: 'change' | 'add' | 'unlink' | 'addDir' | 'unlinkDir';
  path: string;
  timestamp: Date;
}

export interface ServerInfo {
  projectId: string;
  port: number;
  url: string;
  status: 'starting' | 'ready' | 'error' | 'stopped';
  processId?: string;
}

// Event types for WebContainer compatibility
export interface WebContainerEvents {
  'server-ready': (port: number, url: string) => void;
  'port': (port: number, type: 'open' | 'close', url: string) => void;
  'preview-message': (message: any) => void;
  'file-change': (event: FileChangeEvent) => void;
  'ready': () => void;
  'error': (error: Error) => void;
}

// Process interface for WebContainer compatibility
export interface Process {
  readonly pid: number;
  readonly exitCode: number | null;
  
  kill(signal?: string): void;
  on(event: string, listener: Function): this;
  off(event: string, listener: Function): this;
  write(data: string): void;
  resize(cols: number, rows: number): void;
}

// File system interface for WebContainer compatibility
export interface FileSystemBridge {
  writeFile(path: string, content: string | Buffer): Promise<void>;
  readFile(path: string, encoding?: string): Promise<string | Buffer>;
  deleteFile(path: string): Promise<void>;
  mkdir(path: string, options?: MkdirOptions): Promise<void>;
  readdir(path: string, options?: ReaddirOptions): Promise<Dirent[]>;
  rmdir(path: string, options?: RmdirOptions): Promise<void>;
  watch(path: string, options?: WatchOptions): Promise<FileWatcher>;
  watchPaths(patterns: WatchPatterns, callback: (path: string, event: string) => void): Promise<void>;
}

export interface MkdirOptions {
  recursive?: boolean;
  mode?: number;
}

export interface ReaddirOptions {
  withFileTypes?: boolean;
  encoding?: string;
}

export interface RmdirOptions {
  recursive?: boolean;
}

export interface Dirent {
  name: string;
  isFile(): boolean;
  isDirectory(): boolean;
  isSymbolicLink(): boolean;
}

// Process manager interface
export interface ProcessManager {
  spawn(command: string, args: string[], options?: SpawnOptions): Promise<Process>;
  kill(processId: string, signal?: string): Promise<void>;
  getProcessStatus(processId: string): Promise<ProcessStatus>;
  listProcesses(): Promise<Process[]>;
}

// Port manager interface
export interface PortManager {
  allocatePort(projectId: string): Promise<number>;
  releasePort(port: number): Promise<void>;
  getPortInfo(port: number): Promise<PortInfo | null>;
  listPorts(): Promise<PortInfo[]>;
}

// Server detector interface
export interface ServerDetector {
  detectServer(projectId: string, port: number): Promise<void>;
  stopMonitoring(projectId: string, port: number): Promise<void>;
  getServerInfo(projectId: string): Promise<ServerInfo[]>;
}

// WebContainer shim interface
export interface WebContainerShim {
  boot(options: BootOptions): Promise<void>;
  readonly fs: FileSystemBridge;
  spawn(command: string, args: string[], options?: SpawnOptions): Promise<Process>;
  on(event: string, callback: Function): void;
  off(event: string, callback: Function): void;
  readonly workdir: string;
  readonly preview: any;
  searchText(query: string, options?: any, onProgress?: Function): Promise<any[]>;
  readonly internal: {
    watchPaths(patterns: WatchPatterns, callback: (path: string, event: string) => void): Promise<void>;
  };
}
