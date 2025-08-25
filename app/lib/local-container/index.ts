// Local Container - WebContainer Drop-in Replacement
// This module provides a Local File System implementation that maintains
// 100% API compatibility with WebContainer

export { LocalWebContainerShim } from './local-webcontainer-shim';
export { LocalProjectManager } from './project-manager';
export { LocalFileSystemBridge } from './file-system-bridge';
export { LocalProcessManager } from './process-manager';
export { LocalPortManager } from './port-manager';
export { LocalServerDetector } from './server-detector';

// Re-export types for external use
export type {
  ProjectEnvironment,
  ContainerConfig,
  SpawnOptions,
  WatchOptions,
  FileWatcher,
  ProcessStatus,
  ResourceUsage
} from './types';

// Re-export constants
export { BOLT_PROJECTS_ROOT, DEFAULT_WORKING_DIR } from './constants';

// Re-export error classes
export {
  LocalContainerError,
  ProjectNotFoundError,
  FileOperationError,
  ProcessError,
  PortAllocationError
} from './errors';
