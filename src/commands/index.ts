import type { Command } from 'commander';
import { registerLoginCommand } from './login.js';
import { registerLogoutCommand } from './logout.js';
import { registerProfileCommand } from './profile.js';
import { registerConfigCommand } from './config.js';
import { registerWorkspaceCommand } from './workspace.js';
import { registerVersionCommand } from './version.js';
import { registerCrudCommands } from './crud.js';
import { registerModuleCommands } from './register-modules.js';
import { registerMcpCommand } from './mcp.js';
import { registerHelpCommand } from './help.js';
import { registerAddSkillCommand } from './add-skill.js';
import { registerAddMcpCommand } from './add-mcp.js';

export function registerAllCommands(program: Command): void {
  registerHelpCommand(program);
  registerLoginCommand(program);
  registerLogoutCommand(program);
  registerProfileCommand(program);
  registerConfigCommand(program);
  registerWorkspaceCommand(program);
  registerVersionCommand(program);
  registerMcpCommand(program);
  registerAddSkillCommand(program);
  registerAddMcpCommand(program);
  registerCrudCommands(program);
  registerModuleCommands(program);
}
