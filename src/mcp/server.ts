import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ZentaoClient } from '../api/client.js';
import { ensureAuth } from '../auth/flow.js';
import { registerModuleTools } from './tools.js';
import { getCliVersion } from '../utils/version.js';

export interface AuthProvider {
  getClient(): Promise<ZentaoClient>;
  resetClient(): void;
}

export function createAuthProvider(options?: { insecure?: boolean; timeout?: number }): AuthProvider {
  let client: ZentaoClient | null = null;
  let clientPromise: Promise<ZentaoClient> | null = null;
  let generation = 0;

  return {
    async getClient(): Promise<ZentaoClient> {
      if (client) return client;
      if (!clientPromise) {
        const requestGeneration = generation;
        clientPromise = ensureAuth(options)
          .then((auth) => {
            if (requestGeneration === generation) client = auth.client;
            return auth.client;
          })
          .finally(() => {
            if (requestGeneration === generation) clientPromise = null;
          });
      }
      return clientPromise;
    },
    resetClient(): void {
      generation += 1;
      client = null;
      clientPromise = null;
    },
  };
}

export async function startMcpServer(options?: { insecure?: boolean; timeout?: number }): Promise<void> {
  const server = new McpServer(
    { name: 'zentao-cli-v18', version: getCliVersion() },
    { capabilities: { tools: {} } },
  );

  const auth = createAuthProvider(options);
  registerModuleTools(server, auth);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
