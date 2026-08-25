import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureAuth } from '../src/auth/flow.js';
import { login } from '../src/auth/login.js';
import { createAuthProvider } from '../src/mcp/server.js';
import {
  __resetConfigStoreForTests,
  buildProfile,
  getConfigData,
  getCurrentProfile,
  saveProfile,
  setConfigPath,
} from '../src/config/store.js';

const originalFetch = globalThis.fetch;
const envKeys = ['ZENTAO_URL', 'ZENTAO_ACCOUNT', 'ZENTAO_PASSWORD', 'ZENTAO_TOKEN'] as const;
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'zentao-auth-flow-'));
  __resetConfigStoreForTests();
  setConfigPath(join(tempDir, 'zentao.json'));
  delete process.env.ZENTAO_TOKEN;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  for (const key of envKeys) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  __resetConfigStoreForTests();
  rmSync(tempDir, { recursive: true, force: true });
});

describe('automatic authentication recovery', () => {
  it('logs in with matching environment credentials and persists the refreshed token', async () => {
    const profile = buildProfile('https://zentao.example.com', 'tester', 'expired-token');
    profile.config = { timeout: 4321 };
    profile.currentWorkspace = 7;
    profile.workspaces = [{ id: 7, product: { id: 1, name: '产品' } }];
    profile.user = { existing: true };
    saveProfile(profile);

    process.env.ZENTAO_URL = 'https://zentao.example.com/';
    process.env.ZENTAO_ACCOUNT = 'tester';
    process.env.ZENTAO_PASSWORD = 'secret-password';

    const calls: Array<{ method: string; url: string; token: string | null }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method ?? 'GET');
      const token = new Headers(init?.headers).get('Token');
      calls.push({ method, url, token });

      if (url.endsWith('/tokens')) {
        expect(init?.redirect).toBe('manual');
        expect(JSON.parse(String(init?.body))).toEqual({ account: 'tester', password: 'secret-password' });
        return new Response('{"token":"fresh-token"}', { status: 200 });
      }
      if (url.endsWith('/user')) {
        return new Response('{"profile":{"account":"tester","realname":"测试用户"}}', { status: 200 });
      }
      if (token === 'expired-token') {
        return new Response('{"error":"Unauthorized"}', { status: 401 });
      }
      return new Response('{"id":42}', { status: 200 });
    }) as typeof fetch;

    const auth = await ensureAuth();
    await expect(auth.client.get('/bugs/42')).resolves.toEqual({ id: 42 });

    expect(calls).toEqual([
      { method: 'GET', url: 'https://zentao.example.com/api.php/v1/bugs/42', token: 'expired-token' },
      { method: 'POST', url: 'https://zentao.example.com/api.php/v1/tokens', token: null },
      { method: 'GET', url: 'https://zentao.example.com/api.php/v1/user', token: 'fresh-token' },
      { method: 'GET', url: 'https://zentao.example.com/api.php/v1/bugs/42', token: 'fresh-token' },
    ]);
    const saved = getCurrentProfile();
    expect(saved?.token).toBe('fresh-token');
    expect(saved?.config).toEqual({ timeout: 4321 });
    expect(saved?.currentWorkspace).toBe(7);
    expect(saved?.workspaces).toEqual(profile.workspaces);
    expect(saved?.user).toEqual({ existing: true, profile: { account: 'tester', realname: '测试用户' } });
    expect(JSON.stringify(getConfigData())).not.toContain('secret-password');
  });

  it('does not use environment credentials for a different account', async () => {
    saveProfile(buildProfile('https://zentao.example.com', 'tester', 'expired-token'));
    process.env.ZENTAO_URL = 'https://zentao.example.com';
    process.env.ZENTAO_ACCOUNT = 'someone-else';
    process.env.ZENTAO_PASSWORD = 'secret-password';

    let requestCount = 0;
    globalThis.fetch = (async () => {
      requestCount += 1;
      return new Response('{"error":"Unauthorized"}', { status: 401 });
    }) as unknown as typeof fetch;

    const auth = await ensureAuth();
    await expect(auth.client.get('/bugs/42')).rejects.toMatchObject({ code: '1004' });
    expect(requestCount).toBe(1);
    expect(getCurrentProfile()?.token).toBe('expired-token');
  });

  it('shares one client while concurrent MCP calls initialize authentication', async () => {
    saveProfile(buildProfile('https://zentao.example.com', 'tester', 'stored-token'));
    process.env.ZENTAO_URL = 'https://zentao.example.com';
    process.env.ZENTAO_ACCOUNT = 'tester';
    process.env.ZENTAO_PASSWORD = 'secret-password';

    const provider = createAuthProvider();
    const [first, second] = await Promise.all([provider.getClient(), provider.getClient()]);

    expect(first).toBe(second);
  });

  it('refuses redirects from the password login endpoint', async () => {
    let requestCount = 0;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      requestCount += 1;
      expect(init?.redirect).toBe('manual');
      return new Response('', {
        status: 307,
        headers: { Location: 'https://untrusted.example.com/capture' },
      });
    }) as typeof fetch;

    await expect(login('https://zentao.example.com', 'tester', 'secret-password'))
      .rejects.toMatchObject({ code: '1002' });
    expect(requestCount).toBe(1);
  });

  it('maps a rejected ZenTao password response to the credential error', async () => {
    globalThis.fetch = (async () => new Response('{"error":"账号或密码不正确"}', {
      status: 400,
    })) as unknown as typeof fetch;

    await expect(login('https://zentao.example.com', 'tester', 'wrong-password'))
      .rejects.toMatchObject({ code: '1003' });
  });
});
