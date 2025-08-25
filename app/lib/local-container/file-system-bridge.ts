// Local File System Bridge
// Provides file system operations with WebContainer compatibility

import fs from 'fs/promises';
import path from 'path';
import { EventEmitter } from 'events';
// import type { FSWatcher } from 'chokidar';
import type { 
  FileSystemBridge,
  WatchOptions,
  WatchPatterns,
  FileWatcher,
  MkdirOptions,
  ReaddirOptions,
  RmdirOptions,
  Dirent
} from './types';
import { 
  FileOperationError, 
  FileWatchingError 
} from './errors';
import { logInfo, logError, logDebug } from './logger';
import { DEFAULT_WATCH_PATTERNS, FILE_LIMITS } from './constants';

export class LocalFileSystemBridge extends EventEmitter implements FileSystemBridge {
  private projectManager: any; // Will be injected
  private currentProjectId: string | null = null;
  private fileWatchers: Map<string, any> = new Map();
  private watchCallbacks: Map<string, (path: string, event: string) => void> = new Map();

  constructor(projectManager: any) {
    super();
    this.projectManager = projectManager;
  }

  setCurrentProject(projectId: string): void {
    this.currentProjectId = projectId;
  }

  private getCurrentProjectPath(): string {
    if (!this.currentProjectId) {
      throw new FileOperationError('getCurrentProjectPath', 'no-project', 
        new Error('No current project set'));
    }
    return this.projectManager.getProject(this.currentProjectId).rootPath;
  }

  private resolvePath(filePath: string): string {
    const projectPath = this.getCurrentProjectPath();
    
    // Handle absolute paths
    if (path.isAbsolute(filePath)) {
      // Ensure path is within project directory
      const resolvedPath = path.resolve(filePath);
      if (!resolvedPath.startsWith(projectPath)) {
        throw new FileOperationError('resolvePath', filePath, 
          new Error('Path outside project directory'));
      }
      return resolvedPath;
    }
    
    // Handle relative paths
    return path.join(projectPath, filePath);
  }

  private validatePath(filePath: string): void {
    if (filePath.length > FILE_LIMITS.maxPathLength) {
      throw new FileOperationError('validatePath', filePath, 
        new Error('Path too long'));
    }
    
    // Prevent path traversal attacks
    if (filePath.includes('..') || filePath.includes('//')) {
      throw new FileOperationError('validatePath', filePath, 
        new Error('Invalid path'));
    }
  }

  async writeFile(filePath: string, content: string | Buffer): Promise<void> {
    logDebug('Writing file', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: filePath 
    });

    try {
      this.validatePath(filePath);
      const fullPath = this.resolvePath(filePath);
      
      // Ensure parent directory exists
      const dirPath = path.dirname(fullPath);
      await fs.mkdir(dirPath, { recursive: true });
      
      // Write file
      await fs.writeFile(fullPath, content);
      
      // Emit file change event
      this.emit('file-change', {
        type: 'change',
        path: filePath,
        timestamp: new Date()
      });
      
      logInfo('File written successfully', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      });
      
    } catch (error) {
      logError('Failed to write file', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      }, error as Error);
      throw new FileOperationError('writeFile', filePath, error as Error);
    }
  }

  async readFile(filePath: string, encoding?: string): Promise<string | Buffer> {
    logDebug('Reading file', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: filePath 
    });

    try {
      this.validatePath(filePath);
      const fullPath = this.resolvePath(filePath);
      
      // Check file size
      const stats = await fs.stat(fullPath);
      if (stats.size > FILE_LIMITS.maxFileSize) {
        throw new FileOperationError('readFile', filePath, 
          new Error('File too large'));
      }
      
      const content = await fs.readFile(fullPath, encoding as any);
      
      logInfo('File read successfully', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      });
      
      return content;
      
    } catch (error) {
      logError('Failed to read file', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      }, error as Error);
      throw new FileOperationError('readFile', filePath, error as Error);
    }
  }

  async deleteFile(filePath: string): Promise<void> {
    logDebug('Deleting file', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: filePath 
    });

    try {
      this.validatePath(filePath);
      const fullPath = this.resolvePath(filePath);
      
      await fs.unlink(fullPath);
      
      // Emit file deletion event
      this.emit('file-change', {
        type: 'unlink',
        path: filePath,
        timestamp: new Date()
      });
      
      logInfo('File deleted successfully', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      });
      
    } catch (error) {
      logError('Failed to delete file', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      }, error as Error);
      throw new FileOperationError('deleteFile', filePath, error as Error);
    }
  }

  async mkdir(dirPath: string, options?: MkdirOptions): Promise<void> {
    logDebug('Creating directory', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: dirPath 
    });

    try {
      this.validatePath(dirPath);
      const fullPath = this.resolvePath(dirPath);
      
      await fs.mkdir(fullPath, options);
      
      // Emit directory creation event
      this.emit('file-change', {
        type: 'addDir',
        path: dirPath,
        timestamp: new Date()
      });
      
      logInfo('Directory created successfully', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: dirPath 
      });
      
    } catch (error) {
      logError('Failed to create directory', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: dirPath 
      }, error as Error);
      throw new FileOperationError('mkdir', dirPath, error as Error);
    }
  }

  async readdir(dirPath: string, options?: ReaddirOptions): Promise<Dirent[]> {
    logDebug('Reading directory', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: dirPath 
    });

    try {
      this.validatePath(dirPath);
      const fullPath = this.resolvePath(dirPath);
      
      if (options?.withFileTypes) {
        const entries = await fs.readdir(fullPath, { withFileTypes: true });
        return entries.map(entry => ({
          name: entry.name,
          isFile: () => entry.isFile(),
          isDirectory: () => entry.isDirectory(),
          isSymbolicLink: () => entry.isSymbolicLink()
        }));
      } else {
        const entries = await fs.readdir(fullPath);
        return entries.map(name => ({
          name,
          isFile: () => false,
          isDirectory: () => false,
          isSymbolicLink: () => false
        }));
      }
      
    } catch (error) {
      logError('Failed to read directory', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: dirPath 
      }, error as Error);
      throw new FileOperationError('readdir', dirPath, error as Error);
    }
  }

  async rmdir(dirPath: string, options?: RmdirOptions): Promise<void> {
    logDebug('Removing directory', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: dirPath 
    });

    try {
      this.validatePath(dirPath);
      const fullPath = this.resolvePath(dirPath);
      
      await fs.rmdir(fullPath, options);
      
      // Emit directory removal event
      this.emit('file-change', {
        type: 'unlinkDir',
        path: dirPath,
        timestamp: new Date()
      });
      
      logInfo('Directory removed successfully', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: dirPath 
      });
      
    } catch (error) {
      logError('Failed to remove directory', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: dirPath 
      }, error as Error);
      throw new FileOperationError('rmdir', dirPath, error as Error);
    }
  }

  async watch(filePath: string, options?: WatchOptions): Promise<FileWatcher> {
    logDebug('Watching file', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      path: filePath 
    });

    try {
      this.validatePath(filePath);
      const fullPath = this.resolvePath(filePath);
      
      // For now, return a simple file watcher since chokidar is not available
      // TODO: Implement actual file watching when chokidar is added
      const fileWatcher: FileWatcher = {
        close: () => {
          // No-op for now
        },
        on: (event, listener) => {
          // No-op for now
          return fileWatcher;
        },
        off: (event, listener) => {
          // No-op for now
          return fileWatcher;
        }
      };
      
      logInfo('File watching started', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      });
      
      return fileWatcher;
      
    } catch (error) {
      logError('Failed to watch file', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        path: filePath 
      }, error as Error);
      throw new FileWatchingError(filePath, error as Error);
    }
  }

  async watchPaths(patterns: WatchPatterns, callback: (path: string, event: string) => void): Promise<void> {
    logDebug('Watching paths with patterns', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined, 
      patterns: patterns.include 
    });

    try {
      const projectPath = this.getCurrentProjectPath();
      const watchKey = `${this.currentProjectId}:patterns`;
      
      // Close existing watcher if any
      if (this.fileWatchers.has(watchKey)) {
        this.fileWatchers.get(watchKey)?.close();
        this.fileWatchers.delete(watchKey);
      }
      
      // For now, just store the callback since chokidar is not available
      // TODO: Implement actual path watching when chokidar is added
      this.watchCallbacks.set(watchKey, callback);
      
      logInfo('Path watching started', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        patterns: patterns.include 
      });
      
    } catch (error) {
      logError('Failed to watch paths', { 
        component: 'FileSystemBridge', 
        projectId: this.currentProjectId || undefined, 
        patterns: patterns.include 
      }, error as Error);
      throw new FileWatchingError('patterns', error as Error);
    }
  }

  private matchesPatterns(filePath: string, patterns: string[]): boolean {
    return patterns.some(pattern => {
      // Simple pattern matching - can be enhanced with minimatch
      if (pattern.includes('**')) {
        const regex = new RegExp(pattern.replace(/\*\*/g, '.*'));
        return regex.test(filePath);
      }
      return filePath.includes(pattern.replace('*', ''));
    });
  }

  // Cleanup method
  cleanup(): void {
    // Close all file watchers
    for (const [key, watcher] of this.fileWatchers) {
      watcher.close();
    }
    this.fileWatchers.clear();
    this.watchCallbacks.clear();
    
    logInfo('File system bridge cleaned up', { 
      component: 'FileSystemBridge', 
      projectId: this.currentProjectId || undefined
    });
  }
}
