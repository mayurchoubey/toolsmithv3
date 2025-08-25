// Local Project Manager
// Handles project creation, isolation, and lifecycle management

import fs from 'fs/promises';
import path from 'path';
import { EventEmitter } from 'events';
import type { 
  ProjectEnvironment, 
  DependencyInfo, 
  NodeDependencies, 
  PythonDependencies, 
  GlobalDependencies 
} from './types';
import { 
  LocalContainerError, 
  ProjectNotFoundError, 
  EnvironmentError 
} from './errors';
import { logger, logInfo, logError, logTime, logTimeEnd } from './logger';
import { BOLT_PROJECTS_ROOT, DEFAULT_ENV } from './constants';

export class LocalProjectManager extends EventEmitter {
  private projects: Map<string, ProjectEnvironment> = new Map();
  private projectsRoot: string;

  constructor() {
    super();
    this.projectsRoot = BOLT_PROJECTS_ROOT;
    this.ensureProjectsRoot();
  }

  private async ensureProjectsRoot(): Promise<void> {
    try {
      await fs.mkdir(this.projectsRoot, { recursive: true });
      logInfo('Projects root directory ensured', { 
        component: 'ProjectManager', 
        path: this.projectsRoot 
      });
    } catch (error) {
      logError('Failed to create projects root directory', { 
        component: 'ProjectManager', 
        path: this.projectsRoot 
      }, error as Error);
      throw new EnvironmentError('projects root', error as Error);
    }
  }

  async createProject(projectId: string): Promise<ProjectEnvironment> {
    logTime('Project creation', { component: 'ProjectManager', projectId });
    
    try {
      const projectPath = path.join(this.projectsRoot, projectId);
      
      // Check if project already exists
      if (this.projects.has(projectId)) {
        throw new LocalContainerError(`Project ${projectId} already exists`, 'PROJECT_EXISTS');
      }

      // Create project directory structure
      await this.createProjectStructure(projectPath);
      
      // Initialize project environment
      const projectEnv = await this.initializeProjectEnvironment(projectId, projectPath);
      
      // Store project reference
      this.projects.set(projectId, projectEnv);
      
      // Emit project created event
      this.emit('project-created', projectId, projectEnv);
      
      logInfo('Project created successfully', { 
        component: 'ProjectManager', 
        projectId, 
        path: projectPath 
      });
      
      logTimeEnd('Project creation', { component: 'ProjectManager', projectId });
      return projectEnv;
      
    } catch (error) {
      logError('Failed to create project', { 
        component: 'ProjectManager', 
        projectId 
      }, error as Error);
      throw error;
    }
  }

  private async createProjectStructure(projectPath: string): Promise<void> {
    const directories = [
      projectPath,
      path.join(projectPath, '.bolt-env'),
      path.join(projectPath, 'src'),
      path.join(projectPath, 'public'),
      path.join(projectPath, 'dist'),
      path.join(projectPath, 'node_modules')
    ];

    for (const dir of directories) {
      await fs.mkdir(dir, { recursive: true });
    }

    // Create .gitignore if it doesn't exist
    const gitignorePath = path.join(projectPath, '.gitignore');
    try {
      await fs.access(gitignorePath);
    } catch {
      const gitignoreContent = [
        'node_modules/',
        'dist/',
        'build/',
        '.bolt-env/',
        '*.log',
        '.env.local',
        '.env.development.local',
        '.env.test.local',
        '.env.production.local'
      ].join('\n');
      
      await fs.writeFile(gitignorePath, gitignoreContent);
    }
  }

  private async initializeProjectEnvironment(
    projectId: string, 
    projectPath: string
  ): Promise<ProjectEnvironment> {
    // Scan for existing dependencies
    const dependencies = await this.scanDependencies(projectPath);
    
    // Build environment variables
    const env = {
      ...DEFAULT_ENV,
      PROJECT_ID: projectId,
      PROJECT_ROOT: projectPath,
      HOME: projectPath,
      USER: process.env.USER || 'bolt',
      PATH: this.buildProjectPath(projectPath)
    };

    const projectEnv: ProjectEnvironment = {
      id: projectId,
      rootPath: projectPath,
      workingDir: projectPath,
      env,
      dependencies,
      createdAt: new Date(),
      status: 'created'
    };

    // Save environment configuration
    const envConfigPath = path.join(projectPath, '.bolt-env', 'config.json');
    await fs.writeFile(envConfigPath, JSON.stringify(projectEnv, null, 2));

    return projectEnv;
  }

  private async scanDependencies(projectPath: string): Promise<DependencyInfo> {
    const dependencies: DependencyInfo = {
      node: { packages: {}, scripts: {}, engines: {} },
      python: { packages: [], version: '3.9', virtualEnv: '' },
      global: { tools: [], version: '1.0.0' }
    };

    try {
      // Scan package.json
      const packageJsonPath = path.join(projectPath, 'package.json');
      try {
        const packageJsonContent = await fs.readFile(packageJsonPath, 'utf8');
        const packageJson = JSON.parse(packageJsonContent);
        
        dependencies.node.packages = packageJson.dependencies || {};
        dependencies.node.scripts = packageJson.scripts || {};
        dependencies.node.engines = packageJson.engines || {};
      } catch {
        // No package.json exists, use defaults
      }

      // Scan requirements.txt
      const requirementsPath = path.join(projectPath, 'requirements.txt');
      try {
        const requirementsContent = await fs.readFile(requirementsPath, 'utf8');
        dependencies.python.packages = requirementsContent
          .split('\n')
          .map(line => line.trim())
          .filter(line => line && !line.startsWith('#'));
      } catch {
        // No requirements.txt exists, use defaults
      }

      // Check for global tools
      const globalTools = ['git', 'node', 'npm', 'python3'];
      dependencies.global.tools = globalTools.filter(tool => {
        try {
          require('child_process').execSync(`which ${tool}`, { stdio: 'ignore' });
          return true;
        } catch {
          return false;
        }
      });

    } catch (error) {
      logError('Failed to scan dependencies', { 
        component: 'ProjectManager', 
        path: projectPath 
      }, error as Error);
    }

    return dependencies;
  }

  private buildProjectPath(projectPath: string): string {
    const projectNodeModules = path.join(projectPath, 'node_modules', '.bin');
    const globalNodeModules = path.join(process.env.HOME || '', '.npm-global', 'bin');
    const systemPath = process.env.PATH || '';
    
    return [projectNodeModules, globalNodeModules, systemPath]
      .filter(Boolean)
      .join(path.delimiter);
  }

  async getProject(projectId: string): Promise<ProjectEnvironment> {
    const project = this.projects.get(projectId);
    if (!project) {
      throw new ProjectNotFoundError(projectId);
    }
    return project;
  }

  async listProjects(): Promise<ProjectEnvironment[]> {
    return Array.from(this.projects.values());
  }

  async startProject(projectId: string): Promise<void> {
    const project = await this.getProject(projectId);
    project.status = 'running';
    
    logInfo('Project started', { 
      component: 'ProjectManager', 
      projectId 
    });
    
    this.emit('project-started', projectId, project);
  }

  async stopProject(projectId: string): Promise<void> {
    const project = await this.getProject(projectId);
    project.status = 'stopped';
    
    logInfo('Project stopped', { 
      component: 'ProjectManager', 
      projectId 
    });
    
    this.emit('project-stopped', projectId, project);
  }

  async destroyProject(projectId: string): Promise<void> {
    logTime('Project destruction', { component: 'ProjectManager', projectId });
    
    try {
      const project = await this.getProject(projectId);
      
      // Stop project if running
      if (project.status === 'running') {
        await this.stopProject(projectId);
      }
      
      // Clean up project directory
      await fs.rm(project.rootPath, { recursive: true, force: true });
      
      // Remove from projects map
      this.projects.delete(projectId);
      
      logInfo('Project destroyed successfully', { 
        component: 'ProjectManager', 
        projectId 
      });
      
      this.emit('project-destroyed', projectId);
      
      logTimeEnd('Project destruction', { component: 'ProjectManager', projectId });
      
    } catch (error) {
      logError('Failed to destroy project', { 
        component: 'ProjectManager', 
        projectId 
      }, error as Error);
      throw error;
    }
  }

  async updateProjectDependencies(projectId: string): Promise<void> {
    const project = await this.getProject(projectId);
    const dependencies = await this.scanDependencies(project.rootPath);
    project.dependencies = dependencies;
    
    // Update environment config
    const envConfigPath = path.join(project.rootPath, '.bolt-env', 'config.json');
    await fs.writeFile(envConfigPath, JSON.stringify(project, null, 2));
    
    logInfo('Project dependencies updated', { 
      component: 'ProjectManager', 
      projectId 
    });
  }
}
