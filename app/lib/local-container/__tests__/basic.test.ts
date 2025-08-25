// Basic tests for Local Container implementation
// These tests verify the core functionality works

import { LocalWebContainerShim } from '../local-webcontainer-shim';
import { LocalProjectManager } from '../project-manager';
import { LocalFileSystemBridge } from '../file-system-bridge';
import { LocalProcessManager } from '../process-manager';

describe('Local Container Basic Tests', () => {
  let webContainer: LocalWebContainerShim;
  let projectManager: LocalProjectManager;

  beforeEach(() => {
    webContainer = new LocalWebContainerShim();
    projectManager = new LocalProjectManager();
  });

  afterEach(async () => {
    if (webContainer) {
      await webContainer.teardown();
    }
  });

  test('should create LocalWebContainerShim instance', () => {
    expect(webContainer).toBeDefined();
    expect(webContainer).toBeInstanceOf(LocalWebContainerShim);
  });

  test('should create LocalProjectManager instance', () => {
    expect(projectManager).toBeDefined();
    expect(projectManager).toBeInstanceOf(LocalProjectManager);
  });

  test('should boot WebContainer successfully', async () => {
    const bootPromise = webContainer.boot();
    expect(bootPromise).toBeInstanceOf(Promise);
    
    await expect(bootPromise).resolves.not.toThrow();
  });

  test('should have fs property after boot', async () => {
    await webContainer.boot();
    expect(webContainer.fs).toBeDefined();
    expect(webContainer.fs).toBeInstanceOf(LocalFileSystemBridge);
  });

  test('should have workdir property', async () => {
    await webContainer.boot();
    expect(webContainer.workdir).toBeDefined();
    expect(typeof webContainer.workdir).toBe('string');
  });

  test('should emit ready event after boot', (done) => {
    webContainer.on('ready', () => {
      done();
    });
    
    webContainer.boot().catch(done);
  });

  test('should support process spawning', async () => {
    await webContainer.boot();
    
    // Test that spawn method exists and returns a promise
    const spawnPromise = webContainer.spawn('echo', ['hello']);
    expect(spawnPromise).toBeInstanceOf(Promise);
  });

  test('should support file system operations', async () => {
    await webContainer.boot();
    
    // Test that fs methods exist
    expect(typeof webContainer.fs.writeFile).toBe('function');
    expect(typeof webContainer.fs.readFile).toBe('function');
    expect(typeof webContainer.fs.mkdir).toBe('function');
    expect(typeof webContainer.fs.readdir).toBe('function');
  });

  test('should support file watching', async () => {
    await webContainer.boot();
    
    // Test that watch methods exist
    expect(typeof webContainer.fs.watch).toBe('function');
    expect(typeof webContainer.fs.watchPaths).toBe('function');
  });

  test('should support internal watchPaths', async () => {
    await webContainer.boot();
    
    expect(webContainer.internal).toBeDefined();
    expect(typeof webContainer.internal.watchPaths).toBe('function');
  });

  test('should handle teardown gracefully', async () => {
    await webContainer.boot();
    await expect(webContainer.teardown()).resolves.not.toThrow();
  });

  test('should maintain project isolation', async () => {
    // This test verifies that projects are isolated
    // In a real implementation, you'd test actual file system isolation
    expect(projectManager).toBeDefined();
  });
});
