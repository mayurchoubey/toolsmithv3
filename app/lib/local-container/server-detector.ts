// Local Server Detector
// Detects and monitors development servers for Local Container

import { EventEmitter } from 'events';
import type { ServerDetector, ServerInfo } from './types';
import { logInfo, logError, logDebug } from './logger';

export class LocalServerDetector extends EventEmitter implements ServerDetector {
  private activeServers: Map<string, ServerInfo> = new Map();
  private portManager: any; // Will be injected
  private monitoringIntervals: Map<string, NodeJS.Timeout> = new Map();

  constructor(portManager: any) {
    super();
    this.portManager = portManager;
  }

  async detectServer(projectId: string, port: number): Promise<void> {
    logDebug('Detecting server', { 
      component: 'ServerDetector', 
      projectId, 
      port 
    });

    try {
      // Create server info
      const serverInfo: ServerInfo = {
        projectId,
        port,
        url: `http://localhost:${port}`,
        status: 'starting'
      };

      // Store server info
      const serverKey = `${projectId}:${port}`;
      this.activeServers.set(serverKey, serverInfo);

      // Start monitoring
      await this.startMonitoring(projectId, port);

      // Emit server detected event
      this.emit('server-detected', serverInfo);

      logInfo('Server detection started', { 
        component: 'ServerDetector', 
        projectId, 
        port 
      });

    } catch (error) {
      logError('Failed to detect server', { 
        component: 'ServerDetector', 
        projectId, 
        port 
      }, error as Error);
      throw error;
    }
  }

  async stopMonitoring(projectId: string, port: number): Promise<void> {
    logDebug('Stopping server monitoring', { 
      component: 'ServerDetector', 
      projectId, 
      port 
    });

    try {
      const serverKey = `${projectId}:${port}`;
      
      // Stop monitoring interval
      const interval = this.monitoringIntervals.get(serverKey);
      if (interval) {
        clearInterval(interval);
        this.monitoringIntervals.delete(serverKey);
      }

      // Update server status
      const serverInfo = this.activeServers.get(serverKey);
      if (serverInfo) {
        serverInfo.status = 'stopped';
        this.activeServers.set(serverKey, serverInfo);
      }

      // Emit server stopped event
      this.emit('server-stopped', serverInfo);

      logInfo('Server monitoring stopped', { 
        component: 'ServerDetector', 
        projectId, 
        port 
      });

    } catch (error) {
      logError('Failed to stop server monitoring', { 
        component: 'ServerDetector', 
        projectId, 
        port 
      }, error as Error);
      throw error;
    }
  }

  async getServerInfo(projectId: string): Promise<ServerInfo[]> {
    const servers: ServerInfo[] = [];
    
    for (const [serverKey, serverInfo] of this.activeServers) {
      if (serverKey.startsWith(`${projectId}:`)) {
        servers.push(serverInfo);
      }
    }
    
    return servers;
  }

  private async startMonitoring(projectId: string, port: number): Promise<void> {
    const serverKey = `${projectId}:${port}`;
    
    // Set up monitoring interval
    const interval = setInterval(async () => {
      try {
        await this.checkServerStatus(projectId, port);
      } catch (error) {
        logError('Error checking server status', { 
          component: 'ServerDetector', 
          projectId, 
          port 
        }, error as Error);
      }
    }, 5000); // Check every 5 seconds

    this.monitoringIntervals.set(serverKey, interval);
  }

  private async checkServerStatus(projectId: string, port: number): Promise<void> {
    const serverKey = `${projectId}:${port}`;
    const serverInfo = this.activeServers.get(serverKey);
    
    if (!serverInfo) {
      return;
    }

    try {
      // Check if server is responding
      const isResponding = await this.pingServer(port);
      
      if (isResponding && serverInfo.status !== 'ready') {
        // Server is ready
        serverInfo.status = 'ready';
        this.activeServers.set(serverKey, serverInfo);
        
        // Emit server ready event
        this.emit('server-ready', port, serverInfo.url);
        
        logInfo('Server is ready', { 
          component: 'ServerDetector', 
          projectId, 
          port 
        });
      } else if (!isResponding && serverInfo.status === 'ready') {
        // Server stopped responding
        serverInfo.status = 'error';
        this.activeServers.set(serverKey, serverInfo);
        
        // Emit server error event
        this.emit('server-error', serverInfo);
        
        logError('Server stopped responding', { 
          component: 'ServerDetector', 
          projectId, 
          port 
        });
      }
    } catch (error) {
      // Server check failed
      if (serverInfo.status !== 'error') {
        serverInfo.status = 'error';
        this.activeServers.set(serverKey, serverInfo);
        
        logError('Server check failed', { 
          component: 'ServerDetector', 
          projectId, 
          port 
        }, error as Error);
      }
    }
  }

  private async pingServer(port: number): Promise<boolean> {
    try {
      // Simple HTTP ping to check if server is responding
      const response = await fetch(`http://localhost:${port}`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(2000) // 2 second timeout
      });
      
      return response.ok;
    } catch {
      return false;
    }
  }

  // Utility methods
  getServerByPort(port: number): ServerInfo | null {
    for (const [serverKey, serverInfo] of this.activeServers) {
      if (serverInfo.port === port) {
        return serverInfo;
      }
    }
    return null;
  }

  isServerRunning(projectId: string, port: number): boolean {
    const serverKey = `${projectId}:${port}`;
    const serverInfo = this.activeServers.get(serverKey);
    return serverInfo?.status === 'ready';
  }

  // Cleanup method
  cleanup(): void {
    // Stop all monitoring intervals
    for (const [serverKey, interval] of this.monitoringIntervals) {
      clearInterval(interval);
    }
    
    this.monitoringIntervals.clear();
    this.activeServers.clear();
    
    logInfo('Server detector cleaned up', { 
      component: 'ServerDetector' 
    });
  }
}
