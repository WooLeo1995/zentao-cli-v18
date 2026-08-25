import { describe, expect, it } from 'bun:test';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ZentaoClient } from '../src/api/client.js';
import { __resetConfigStoreForTests, setConfigPath } from '../src/config/store.js';
import { registerModuleTools } from '../src/mcp/tools.js';
import type { AuthProvider } from '../src/mcp/server.js';
import type { RequestOptions } from '../src/types/index.js';

type ActionSchema = {
  safeParse(value: unknown): { success: boolean };
};

type ToolHandler = (input: Record<string, unknown>) => Promise<{
  content: Array<{ type: string; text: string }>;
}>;

describe('MCP module tools', () => {
  it('includes comment in the zentao_bug action enum and description', () => {
    const schemas = new Map<string, Record<string, unknown>>();
    const descriptions = new Map<string, string>();
    const server = {
      tool: (...args: unknown[]) => {
        const [name, description, schema] = args;
        schemas.set(String(name), schema as Record<string, unknown>);
        descriptions.set(String(name), String(description));
      },
    } as unknown as McpServer;
    const auth = {
      getClient: async () => {
        throw new Error('test must not request a client');
      },
      resetClient: () => undefined,
    } as AuthProvider;

    registerModuleTools(server, auth);

    const bugSchema = schemas.get('zentao_bug');
    const actionSchema = bugSchema?.action as ActionSchema | undefined;
    expect(actionSchema).toBeDefined();
    expect(actionSchema?.safeParse('comment').success).toBe(true);
    expect(actionSchema?.safeParse('unsupported').success).toBe(false);
    expect(descriptions.get('zentao_bug')).toContain('comment');
  });

  it('executes a Bug comment through the registered MCP callback', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'zentao-mcp-comment-'));
    __resetConfigStoreForTests();
    setConfigPath(join(tempDir, 'config.json'));

    try {
      const handlers = new Map<string, ToolHandler>();
      const server = {
        tool: (...args: unknown[]) => {
          handlers.set(String(args[0]), args.at(-1) as ToolHandler);
        },
      } as unknown as McpServer;
      const calls: Array<{ method: string; path: string; options?: RequestOptions }> = [];
      let readCount = 0;
      const client = {
        request: async (method: string, path: string, options?: RequestOptions) => {
          calls.push({ method, path, options });
          if (method.toLowerCase() === 'get') {
            if (path === '/user') {
              return { profile: { account: 'tester', realname: '测试用户' } };
            }
            readCount += 1;
            return readCount === 1
              ? { actions: [{ id: 10, action: 'opened' }] }
              : { actions: [{ id: 10, action: 'opened' }, { id: 11, action: 'commented', actor: '测试用户', comment: 'MCP 回调备注' }] };
          }
          return { status: 'success', responseBody: '<script>reload</script>' };
        },
      } as unknown as ZentaoClient;
      const auth = {
        getClient: async () => client,
        resetClient: () => undefined,
      } as AuthProvider;

      registerModuleTools(server, auth);
      const handler = handlers.get('zentao_bug');
      expect(handler).toBeDefined();

      const result = await handler!({
        action: 'comment',
        id: 42,
        params: { comment: 'MCP 回调备注' },
      });

      expect(calls[2]).toEqual({
        method: 'post',
        path: '/action-comment-bug-42.html',
        options: {
          query: {},
          body: { comment: 'MCP 回调备注' },
          endpointBase: 'server',
          bodyEncoding: 'form',
          responseType: 'web-action',
        },
      });
      expect(JSON.parse(result.content[0].text)).toEqual({
        status: 'success',
        responseBody: '<script>reload</script>',
        verifiedActionID: 11,
      });
    } finally {
      __resetConfigStoreForTests();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
