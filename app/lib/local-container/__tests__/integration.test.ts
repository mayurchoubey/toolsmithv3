// Integration tests for Local Container
// Tests the complete workflow from project creation to cleanup

import { LocalWebContainerShim } from '../local-webcontainer-shim';
import { LocalProjectManager } from '../project-manager';
import { LocalFileSystemBridge } from '../file-system-bridge';
import { LocalProcessManager } from '../process-manager';

describe('Local Container Integration Tests', () => {
  let webContainer: LocalWebContainerShim;
  let projectManager: LocalProjectManager;
  let fileSystem: LocalFileSystemBridge;
  let processManager: LocalProcessManager;

  beforeEach(async () => {
    webContainer = new LocalWebContainerShim();
    projectManager = new LocalProjectManager();
    fileSystem = new LocalFileSystemBridge(projectManager);
    processManager = new LocalProcessManager(projectManager);
    
    // Boot the container
    await webContainer.boot();
  });

  afterEach(async () => {
    if (webContainer) {
      await webContainer.teardown();
    }
  });

  test('should create and manage project lifecycle', async () => {
    const projectId = 'test-project-1';
    
    // Create project
    const project = await projectManager.createProject(projectId);
    expect(project.id).toBe(projectId);
    expect(project.status).toBe('created');
    
    // Start project
    await projectManager.startProject(projectId);
    expect(project.status).toBe('running');
    
    // Stop project
    await projectManager.stopProject(projectId);
    expect(project.status).toBe('stopped');
  });

  test('should handle file system operations', async () => {
    const testContent = 'Hello, Local Container!';
    const testPath = 'test.txt';
    
    // Write file
    await fileSystem.writeFile(testPath, testContent);
    
    // Read file
    const readContent = await fileSystem.readFile(testPath, 'utf8');
    expect(readContent).toBe(testContent);
    
    // Cleanup
    await fileSystem.deleteFile(testPath);
  });

  test('should support process management', async () => {
    const command = 'echo';
    const args = ['Hello from Local Container'];
    
    const process = await processManager.spawn(command, args);
    expect(process).toBeDefined();
    expect(process.pid).toBeGreaterThan(0);
    
    // Cleanup
    process.kill();
  });

  test('should handle container lifecycle', async () => {
    // Test boot
    expect(webContainer.isProjectRunning()).toBe(true);
    
    // Test teardown
    await webContainer.teardown();
    expect(webContainer.isProjectRunning()).toBe(false);
  });

  test('should maintain WebContainer API compatibility', async () => {
    // Test that all WebContainer methods exist
    expect(webContainer.fs).toBeDefined();
    expect(webContainer.spawn).toBeDefined();
    expect(webContainer.workdir).toBeDefined();
    expect(webContainer.preview).toBeDefined();
    expect(webContainer.internal).toBeDefined();
  });

  test('should handle multiple projects', async () => {
    const projectId1 = 'project-1';
    const projectId2 = 'project-2';
    
    // Create multiple projects
    const project1 = await projectManager.createProject(projectId1);
    const project2 = await projectManager.createProject(projectId2);
    
    expect(project1.id).toBe(projectId1);
    expect(project2.id).toBe(projectId2);
    
    // Cleanup
    await projectManager.destroyProject(projectId1);
    await projectManager.destroyProject(projectId2);
  });
});
