// Logging utility for Local Container
// Provides structured logging with different levels and contexts

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

export interface LogContext {
  component: string;
  projectId?: string;
  operation?: string;
  [key: string]: any;
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context: LogContext;
  error?: Error;
}

class LocalContainerLogger {
  private logLevel: LogLevel = LogLevel.INFO;
  private isDevelopment: boolean = process.env.NODE_ENV === 'development';

  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  private shouldLog(level: LogLevel): boolean {
    return level >= this.logLevel;
  }

  private formatMessage(level: LogLevel, message: string, context: LogContext, error?: Error): string {
    const timestamp = new Date().toISOString();
    const levelName = LogLevel[level];
    const contextStr = Object.entries(context)
      .filter(([_, value]) => value !== undefined)
      .map(([key, value]) => `${key}=${value}`)
      .join(' ');

    let formatted = `[${timestamp}] ${levelName}: ${message}`;
    if (contextStr) {
      formatted += ` | ${contextStr}`;
    }
    if (error) {
      formatted += ` | Error: ${error.message}`;
    }

    return formatted;
  }

  private log(level: LogLevel, message: string, context: LogContext, error?: Error): void {
    if (!this.shouldLog(level)) return;

    const formattedMessage = this.formatMessage(level, message, context, error);
    
    switch (level) {
      case LogLevel.DEBUG:
        if (this.isDevelopment) {
          console.debug(formattedMessage);
        }
        break;
      case LogLevel.INFO:
        console.info(formattedMessage);
        break;
      case LogLevel.WARN:
        console.warn(formattedMessage);
        break;
      case LogLevel.ERROR:
        console.error(formattedMessage);
        if (error && this.isDevelopment) {
          console.error(error.stack);
        }
        break;
    }
  }

  debug(message: string, context: LogContext): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  info(message: string, context: LogContext): void {
    this.log(LogLevel.INFO, message, context);
  }

  warn(message: string, context: LogContext): void {
    this.log(LogLevel.WARN, message, context);
  }

  error(message: string, context: LogContext, error?: Error): void {
    this.log(LogLevel.ERROR, message, context, error);
  }

  // Performance logging
  time(label: string, context: LogContext): void {
    if (this.shouldLog(LogLevel.DEBUG)) {
      console.time(`[${context.component}] ${label}`);
    }
  }

  timeEnd(label: string, context: LogContext): void {
    if (this.shouldLog(LogLevel.DEBUG)) {
      console.timeEnd(`[${context.component}] ${label}`);
    }
  }

  // Structured logging for metrics
  metric(name: string, value: number, context: LogContext): void {
    if (this.shouldLog(LogLevel.INFO)) {
      const logEntry: LogEntry = {
        timestamp: new Date().toISOString(),
        level: LogLevel.INFO,
        message: `METRIC: ${name} = ${value}`,
        context
      };
      
      console.info(JSON.stringify(logEntry));
    }
  }
}

// Export singleton instance
export const logger = new LocalContainerLogger();

// Export convenience functions
export const logDebug = (message: string, context: LogContext) => logger.debug(message, context);
export const logInfo = (message: string, context: LogContext) => logger.info(message, context);
export const logWarn = (message: string, context: LogContext) => logger.warn(message, context);
export const logError = (message: string, context: LogContext, error?: Error) => logger.error(message, context, error);
export const logTime = (label: string, context: LogContext) => logger.time(label, context);
export const logTimeEnd = (label: string, context: LogContext) => logger.timeEnd(label, context);
export const logMetric = (name: string, value: number, context: LogContext) => logger.metric(name, value, context);
