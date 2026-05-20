import { Command } from 'commander';
import { startMcpServer } from '../mcp/server.js';
import type { GlobalOptions } from '../types/index.js';

export function registerMcpCommand(program: Command): void {
  program
    .command('mcp')
    .description('启动 MCP 服务（供 AI 助手调用）')
    .action(async () => {
      const globalOpts = program.opts() as GlobalOptions;
      await startMcpServer({ insecure: globalOpts.insecure, timeout: globalOpts.timeout });
    });
}
