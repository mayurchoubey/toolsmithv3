// Custom Error Classes for Local Container
// These errors maintain compatibility with WebContainer error patterns

export class LocalContainerError extends Error {
  public readonly code: string;
  public readonly isLocalContainerError = true;

  constructor(message: string, code: string = 'LOCAL_CONTAINER_ERROR') {
    super(message);
    this.name = 'LocalContainerError';
    this.code = code;
    
    // Maintain proper stack trace for debugging
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, LocalContainerError);
    }
  }
}

export class ProjectNotFoundError extends LocalContainerError {
  constructor(projectId: string) {
    super(`Project not found: ${projectId}`, 'PROJECT_NOT_FOUND');
    this.name = 'ProjectNotFoundError';
  }
}

export class FileOperationError extends LocalContainerError {
  constructor(operation: string, path: string, cause?: Error) {
    const message = `File operation '${operation}' failed for path '${path}'${cause ? `: ${cause.message}` : ''}`;
    super(message, 'FILE_OPERATION_ERROR');
    this.name = 'FileOperationError';
    
    if (cause) {
      this.cause = cause;
    }
  }
}

export class ProcessError extends LocalContainerError {
  constructor(command: string, args: string[], cause?: Error) {
    const message = `Process execution failed for command '${command} ${args.join(' ')}'${cause ? `: ${cause.message}` : ''}`;
    super(message, 'PROCESS_ERROR');
    this.name = 'ProcessError';
    
    if (cause) {
      this.cause = cause;
    }
  }
}

export class PortAllocationError extends LocalContainerError {
  constructor(port: number, cause?: Error) {
    const message = `Port allocation failed for port ${port}${cause ? `: ${cause.message}` : ''}`;
    super(message, 'PORT_ALLOCATION_ERROR');
    this.name = 'PortAllocationError';
    
    if (cause) {
      this.cause = cause;
    }
  }
}

export class FileWatchingError extends LocalContainerError {
  constructor(pattern: string, cause?: Error) {
    const message = `File watching failed for pattern '${pattern}'${cause ? `: ${cause.message}` : ''}`;
    super(message, 'FILE_WATCHING_ERROR');
    this.name = 'FileWatchingError';
    
    if (cause) {
      this.cause = cause;
    }
  }
}

export class EnvironmentError extends LocalContainerError {
  constructor(environment: string, cause?: Error) {
    const message = `Environment setup failed for '${environment}'${cause ? `: ${cause.message}` : ''}`;
    super(message, 'ENVIRONMENT_ERROR');
    this.name = 'EnvironmentError';
    
    if (cause) {
      this.cause = cause;
    }
  }
}

// Error mapping utilities for WebContainer compatibility
export function mapWebContainerError(error: any): LocalContainerError {
  if (error.isLocalContainerError) {
    return error;
  }

  // Map common WebContainer error patterns
  if (error.message?.includes('file')) {
    return new FileOperationError('unknown', 'unknown', error);
  }
  
  if (error.message?.includes('process')) {
    return new ProcessError('unknown', [], error);
  }
  
  if (error.message?.includes('port')) {
    return new PortAllocationError(0, error);
  }

  // Default fallback
  return new LocalContainerError(error.message || 'Unknown error', 'UNKNOWN_ERROR');
}
