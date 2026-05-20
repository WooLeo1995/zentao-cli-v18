import { ZentaoError } from '../errors.js';
import type { RequestOptions } from '../types/index.js';

export interface ClientOptions {
  insecure?: boolean;
  timeout?: number;
}

export class ZentaoClient {
  readonly baseUrl: string;
  private token: string;
  private timeout: number;
  private insecure: boolean;

  constructor(serverUrl: string, token: string, options?: ClientOptions) {
    const url = serverUrl.replace(/\/+$/, '');
    this.baseUrl = `${url}/api.php/v1`;
    this.token = token;
    this.timeout = options?.timeout ?? 10000;
    this.insecure = options?.insecure ?? false;
  }

  async request<T = Record<string, unknown>>(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<T> {
    let url = `${this.baseUrl}${path}`;
    if (options?.query) {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query)) {
        if (value === undefined) continue;
        search.set(key, String(value));
      }
      const qs = search.toString();
      if (qs) url += `?${qs}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options?.timeout ?? this.timeout);

    if (this.insecure) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

    try {
      const response = await fetch(url, {
        method: method.toUpperCase(),
        headers: { 'Token': this.token, 'Content-Type': 'application/json' },
        body: options?.body && !['GET', 'HEAD'].includes(method.toUpperCase())
          ? JSON.stringify(options.body)
          : undefined,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!response.ok) return this.handleHttpError(response);

      const text = await response.text();
      if (!text) return {} as T;
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ZentaoError('E2008', {
          url,
          status: response.status.toString(),
          statusText: response.statusText,
          serverResponse: text,
        });
      }
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof ZentaoError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') throw new ZentaoError('E5001');
      const msg = (error as Error).message ?? '';
      if (msg.includes('SSL') || msg.includes('TLS') || msg.includes('certificate')) throw new ZentaoError('E5002');
      if (msg.includes('ECONNREFUSED') || msg.includes('ENOTFOUND') || msg.includes('fetch failed')) {
        throw new ZentaoError('E1002', { url: this.baseUrl });
      }
      throw error;
    } finally {
      if (this.insecure) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
    }
  }

  private async handleHttpError(response: Response): Promise<never> {
    let body: string | undefined;
    try { body = await response.text(); } catch { /* ignore */ }
    switch (response.status) {
      case 401: throw new ZentaoError('E1004');
      case 403: throw new ZentaoError('E2006');
      case 404: throw new ZentaoError('E2002', { object: response.url });
      default:
        throw new ZentaoError('E2008', {
          url: response.url,
          status: response.status.toString(),
          statusText: response.statusText,
          serverResponse: body ?? '',
        });
    }
  }

  async get<T = Record<string, unknown>>(path: string, query?: Record<string, string | number>): Promise<T> {
    return this.request<T>('GET', path, { query });
  }

  async post<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, { body });
  }

  async put<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PUT', path, { body });
  }

  async del<T = Record<string, unknown>>(path: string): Promise<T> {
    return this.request<T>('DELETE', path);
  }

  setToken(token: string): void { this.token = token; }
}

export function createClient(serverUrl: string, token: string, options?: ClientOptions): ZentaoClient {
  return new ZentaoClient(serverUrl, token, options);
}
