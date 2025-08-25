// Local Port Manager
// Handles port allocation and management for Local Container

import { EventEmitter } from 'events';
import type { PortManager, PortInfo } from './types';
import { PortAllocationError } from './errors';
import { logInfo, logError, logDebug } from './logger';
import { PORT_RANGE } from './constants';

export class LocalPortManager extends EventEmitter implements PortManager {
  private allocatedPorts: Set<number> = new Set();
  private projectPorts: Map<string, Set<number>> = new Map();

  constructor() {
    super();
  }

  async allocatePort(projectId: string): Promise<number> {
    logDebug('Allocating port', { 
      component: 'PortManager', 
      projectId 
    });

    try {
      // Find available port
      const port = await this.findAvailablePort();
      
      // Allocate port
      this.allocatedPorts.add(port);
      
      // Track project port usage
      if (!this.projectPorts.has(projectId)) {
        this.projectPorts.set(projectId, new Set());
      }
      this.projectPorts.get(projectId)!.add(port);
      
      // Create port info
      const portInfo: PortInfo = {
        port,
        projectId,
        service: 'unknown',
        status: 'allocated',
        allocatedAt: new Date()
      };
      
      // Emit port allocated event
      this.emit('port-allocated', portInfo);
      
      logInfo('Port allocated successfully', { 
        component: 'PortManager', 
        projectId, 
        port 
      });
      
      return port;
      
    } catch (error) {
      logError('Failed to allocate port', { 
        component: 'PortManager', 
        projectId 
      }, error as Error);
      throw new PortAllocationError(0, error as Error);
    }
  }

  async releasePort(port: number): Promise<void> {
    logDebug('Releasing port', { 
      component: 'PortManager', 
      port 
    });

    try {
      // Find which project owns this port
      let ownerProjectId: string | null = null;
      for (const [projectId, ports] of this.projectPorts) {
        if (ports.has(port)) {
          ownerProjectId = projectId;
          break;
        }
      }
      
      if (ownerProjectId) {
        // Remove from project ports
        this.projectPorts.get(ownerProjectId)!.delete(port);
        
        // Clean up empty project entries
        if (this.projectPorts.get(ownerProjectId)!.size === 0) {
          this.projectPorts.delete(ownerProjectId);
        }
      }
      
      // Remove from allocated ports
      this.allocatedPorts.delete(port);
      
      // Emit port released event
      this.emit('port-released', port);
      
      logInfo('Port released successfully', { 
        component: 'PortManager', 
        port, 
        projectId: ownerProjectId 
      });
      
    } catch (error) {
      logError('Failed to release port', { 
        component: 'PortManager', 
        port 
      }, error as Error);
      throw error;
    }
  }

  async getPortInfo(port: number): Promise<PortInfo | null> {
    if (!this.allocatedPorts.has(port)) {
      return null;
    }
    
    // Find which project owns this port
    for (const [projectId, ports] of this.projectPorts) {
      if (ports.has(port)) {
        return {
          port,
          projectId,
          service: 'unknown',
          status: 'in-use',
          allocatedAt: new Date() // We don't track exact allocation time for now
        };
      }
    }
    
    return null;
  }

  async listPorts(): Promise<PortInfo[]> {
    const ports: PortInfo[] = [];
    
    for (const [projectId, projectPorts] of this.projectPorts) {
      for (const port of projectPorts) {
        const portInfo = await this.getPortInfo(port);
        if (portInfo) {
          ports.push(portInfo);
        }
      }
    }
    
    return ports;
  }

  private async findAvailablePort(): Promise<number> {
    // Try to find an available port in the range
    for (let port = PORT_RANGE.min; port <= PORT_RANGE.max; port++) {
      if (!this.allocatedPorts.has(port)) {
        // Check if port is actually available on the system
        if (await this.isPortAvailable(port)) {
          return port;
        }
      }
    }
    
    throw new PortAllocationError(0, new Error('No available ports in range'));
  }

  private async isPortAvailable(port: number): Promise<boolean> {
    try {
      // Simple port availability check
      // In a real implementation, you might want to actually try to bind to the port
      return !this.allocatedPorts.has(port);
    } catch {
      return false;
    }
  }

  // Utility methods
  isPortAllocated(port: number): boolean {
    return this.allocatedPorts.has(port);
  }

  getProjectPorts(projectId: string): number[] {
    const ports = this.projectPorts.get(projectId);
    return ports ? Array.from(ports) : [];
  }

  // Cleanup method
  cleanup(): void {
    // Release all ports
    for (const port of this.allocatedPorts) {
      this.releasePort(port).catch(error => {
        logError('Error releasing port during cleanup', { 
          component: 'PortManager', 
          port 
        }, error);
      });
    }
    
    this.allocatedPorts.clear();
    this.projectPorts.clear();
    
    logInfo('Port manager cleaned up', { 
      component: 'PortManager' 
    });
  }
}
