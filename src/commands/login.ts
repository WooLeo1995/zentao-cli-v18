import { Command } from 'commander';
import { login, getEnvCredentials } from '../auth/login.js';
import { promptLogin } from '../auth/prompt.js';
import { saveProfile, buildProfile } from '../config/store.js';
import { ZentaoClient } from '../api/client.js';
import { ZentaoError, formatError } from '../errors.js';
import type { GlobalOptions } from '../types/index.js';

export function registerLoginCommand(program: Command): void {
  program
    .command('login')
    .description('登录禅道服务')
    .option('-s, --server <url>', '禅道服务地址')
    .option('-u, --account <account>', '用户名')
    .option('-p, --password <password>', '密码')
    .option('-t, --token <token>', 'API Token（直接使用 Token 登录，无需密码）')
    .action(async (opts: { server?: string; account?: string; password?: string; token?: string }) => {
      const globalOpts = program.opts() as GlobalOptions;
      try {
        let server = opts.server;
        let account = opts.account;
        let password = opts.password;
        let token = opts.token;

        if (!server || !account) {
          const env = getEnvCredentials();
          server = server ?? env.url;
          account = account ?? env.account;
          password = password ?? env.password;
          token = token ?? env.token;
        }

        if (!server || !account) {
          const prompted = await promptLogin();
          server = server ?? prompted.url;
          account = account ?? prompted.account;
          password = password ?? prompted.password;
          token = token ?? prompted.token;
        }

        if (!server || !account) throw new ZentaoError('E1001');

        let finalToken: string;
        let user: Record<string, unknown> | undefined;

        if (token) {
          finalToken = token;
          try {
            const client = new ZentaoClient(server, token, { insecure: globalOpts.insecure, timeout: globalOpts.timeout });
            user = await client.get<Record<string, unknown>>('/user');
          } catch { /* Token valid but couldn't fetch user */ }
        } else {
          if (!password) throw new ZentaoError('E1001');
          const result = await login(server, account, password, { insecure: globalOpts.insecure, timeout: globalOpts.timeout });
          finalToken = result.token;
          user = result.user;
        }

        const profile = buildProfile(server, account, finalToken, undefined, user);
        saveProfile(profile);

        if (!globalOpts.silent) {
          console.log(`已登录: ${account}@${server.replace(/\/+$/, '')}`);
        }
      } catch (error) {
        if (error instanceof ZentaoError) {
          console.error(formatError(error, globalOpts.format ?? 'markdown'));
          process.exit(1);
        }
        throw error;
      }
    });
}
