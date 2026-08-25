import { ZentaoClient } from '../api/client.js';
import type { LoginResponse } from '../types/index.js';
import { ZentaoError } from '../errors.js';

export interface LoginResult {
  token: string;
  user?: Record<string, unknown>;
}

export interface EnvCredentials {
  url?: string;
  account?: string;
  password?: string;
  token?: string;
}

export async function login(
  serverUrl: string,
  account: string,
  password: string,
  options?: { insecure?: boolean; timeout?: number },
): Promise<LoginResult> {
  const url = serverUrl.replace(/\/+$/, '');
  const baseUrl = `${url}/api.php/v1`;

  const controller = new AbortController();
  const timeout = options?.timeout ?? 10000;
  const timer = setTimeout(() => controller.abort(), timeout);

  if (options?.insecure) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

  try {
    const response = await fetch(`${baseUrl}/tokens`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ account, password }),
      // Never forward credentials to a redirect target. The configured ZenTao
      // token endpoint must answer directly.
      redirect: 'manual',
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new ZentaoError('E1003');
      }
      throw new ZentaoError('E1002', { url });
    }

    // zentao 18.0 v1 API: token may be in JSON body OR in Set-Cookie header (zentaosid)
    let token: string | undefined;
    const text = await response.text();
    if (text) {
      try {
        const data = JSON.parse(text) as LoginResponse;
        token = data.token;
      } catch { /* ignore parse error, try cookie */ }
    }
    if (!token) {
      const setCookie = response.headers.get('set-cookie') ?? '';
      const match = setCookie.match(/zentaosid=([^;]+)/);
      if (match) token = match[1];
    }
    if (!token) throw new ZentaoError('E1003');

    const client = new ZentaoClient(url, token, options);
    let user: Record<string, unknown> | undefined;
    try {
      user = await client.get<Record<string, unknown>>('/user');
    } catch {
      // Token valid but couldn't fetch user — not fatal
    }

    return { token, user };
  } catch (error) {
    if (error instanceof ZentaoError) throw error;
    if (error instanceof Error && error.name === 'AbortError') throw new ZentaoError('E5001');
    const msg = (error as Error).message ?? '';
    if (msg.includes('ECONNREFUSED') || msg.includes('ENOTFOUND') || msg.includes('fetch failed')) {
      throw new ZentaoError('E1002', { url });
    }
    throw error;
  } finally {
    clearTimeout(timer);
    if (options?.insecure) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
  }
}

export function getEnvCredentials(): EnvCredentials {
  return {
    url: process.env.ZENTAO_URL,
    account: process.env.ZENTAO_ACCOUNT,
    password: process.env.ZENTAO_PASSWORD,
    token: process.env.ZENTAO_TOKEN,
  };
}
