import path from 'path';
import os from 'os';

// System Constants
export const BOLT_PROJECTS_ROOT = path.join(os.homedir(), '.bolt-projects');
export const DEFAULT_WORKING_DIR = '/home/project';

// File Watching Patterns
export const DEFAULT_WATCH_PATTERNS = {
  include: [
    '**/*.html',
    '**/*.css', 
    '**/*.js',
    '**/*.jsx',
    '**/*.ts',
    '**/*.tsx',
    '**/*.json',
    '**/*.md',
    '**/*.txt'
  ],
  exclude: [
    '**/node_modules/**',
    '**/.git/**',
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/.bolt-env/**',
    '**/*.log'
  ]
};

// Port Allocation
export const PORT_RANGE = {
  min: 3000,
  max: 9000
};

// Environment Configuration
export const DEFAULT_ENV = {
  NODE_ENV: 'development',
  BOLT_PROJECT: 'true',
  BOLT_LOCAL_CONTAINER: 'true'
};

// File System Limits
export const FILE_LIMITS = {
  maxFileSize: 100 * 1024 * 1024, // 100MB
  maxPathLength: 4096,
  maxConcurrentWatches: 1000
};

// Process Limits
export const PROCESS_LIMITS = {
  maxConcurrentProcesses: 50,
  maxProcessMemory: 512 * 1024 * 1024, // 512MB
  processTimeout: 30000 // 30 seconds
};

// Performance Targets
export const PERFORMANCE_TARGETS = {
  startupTime: 2000, // 2 seconds
  fileOperationTime: 100, // 100ms
  processSpawnTime: 500, // 500ms
  maxMemoryOverhead: 100 * 1024 * 1024 // 100MB
};
