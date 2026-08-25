import { ZentaoError } from '../errors.js';
import type { RequestOptions } from '../types/index.js';

export interface ClientOptions {
  insecure?: boolean;
  timeout?: number;
  refreshToken?: () => Promise<string>;
}

const WEB_ACTION_SUCCESS = /^\uFEFF?\s*<html><meta\s+charset=["']utf-8["']\s*\/><style>body\{background:white\}<\/style><script>\s*if\s*\(\s*parent\s*!==\s*window\s*\)\s*parent\.location\.reload\s*\(\s*true\s*\)\s*;\s*<\/script>\s*$/i;
const WEB_LOCATION_SCRIPT = /^\uFEFF?\s*(?:<html><meta\s+charset=["']utf-8["']\s*\/><style>body\{background:white\}<\/style>)?<script>\s*(?:self|window|parent)\.location(?:\.href)?\s*=\s*(["'])([^"']+)\1\s*;?\s*<\/script>\s*$/i;

function getWebLocationTarget(body: string): string | undefined {
  return body.match(WEB_LOCATION_SCRIPT)?.[2];
}

function isSameOriginAuthRoute(
  location: string | null | undefined,
  requestUrl: string,
  action: 'login' | 'deny',
): boolean {
  if (!location) return false;
  try {
    const request = new URL(requestUrl);
    const target = new URL(location, request);
    if (target.origin !== request.origin) return false;
    const pathPattern = action === 'login'
      ? /(?:^|\/)user-login(?:-[^/]*)?\.html$/i
      : /(?:^|\/)user-deny(?:-[^/]*)?\.html$/i;
    return pathPattern.test(target.pathname)
      || (target.searchParams.get('m') === 'user' && target.searchParams.get('f') === action);
  } catch {
    return false;
  }
}

function encodeFormBody(body: unknown): string | undefined {
  if (body === undefined || body === null) return undefined;
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new ZentaoError('E2009', {
      option: 'body',
      reason: '表单请求体必须是键值对象',
    });
  }

  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    form.append(key, String(value));
  }
  return form.toString();
}

export class ZentaoClient {
  readonly serverUrl: string;
  readonly baseUrl: string;
  private token: string;
  private timeout: number;
  private insecure: boolean;
  private refreshToken?: () => Promise<string>;
  private refreshInFlight?: Promise<string>;

  constructor(serverUrl: string, token: string, options?: ClientOptions) {
    this.serverUrl = serverUrl.replace(/\/+$/, '');
    this.baseUrl = `${this.serverUrl}/api.php/v1`;
    this.token = token;
    this.timeout = options?.timeout ?? 10000;
    this.insecure = options?.insecure ?? false;
    this.refreshToken = options?.refreshToken;
  }

  async request<T = Record<string, unknown>>(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<T> {
    const upperMethod = method.toUpperCase();
    const canReplay = upperMethod === 'GET' || upperMethod === 'HEAD';

    // Validate authentication before a mutating request. Retrying a write after
    // it has been sent could duplicate a create/comment when the response is
    // misleading or arrives after the server committed the operation.
    if (!canReplay && this.refreshToken) {
      await this.ensureAuthenticatedBeforeMutation();
    }

    const attemptedToken = this.token;
    try {
      return await this.requestOnce<T>(method, path, options);
    } catch (error) {
      const tokenExpired = error instanceof ZentaoError && error.code === '1004';
      if (!tokenExpired || !this.refreshToken || !canReplay) throw error;

      // Another concurrent request may already have refreshed this client.
      if (this.token === attemptedToken) await this.refreshExpiredToken();

      // Authentication failures are the only failures replayed, and a safe
      // read operation is replayed at most once. Writes are handled by the
      // authentication preflight above and are never replayed after sending.
      return this.requestOnce<T>(method, path, options);
    }
  }

  private async ensureAuthenticatedBeforeMutation(): Promise<void> {
    const attemptedToken = this.token;
    try {
      await this.requestOnce('GET', '/user');
    } catch (error) {
      const tokenExpired = error instanceof ZentaoError && error.code === '1004';
      if (!tokenExpired) throw error;

      // A concurrent request may have refreshed the client while this probe
      // was in flight. In that case the pending mutation can use the new token.
      if (this.token === attemptedToken) await this.refreshExpiredToken();
    }
  }

  private async refreshExpiredToken(): Promise<void> {
    if (!this.refreshToken) throw new ZentaoError('E1004');

    if (!this.refreshInFlight) {
      this.refreshInFlight = this.refreshToken()
        .then((token) => {
          if (!token.trim()) throw new ZentaoError('E1004');
          this.token = token;
          return token;
        })
        .finally(() => {
          this.refreshInFlight = undefined;
        });
    }

    await this.refreshInFlight;
  }

  private async requestOnce<T = Record<string, unknown>>(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<T> {
    const endpointBase = options?.endpointBase ?? 'v1';
    const bodyEncoding = options?.bodyEncoding ?? 'json';
    const responseType = options?.responseType ?? 'json';
    const requestBase = endpointBase === 'server' ? this.serverUrl : this.baseUrl;
    let url = `${requestBase}${path}`;
    if (options?.query) {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query)) {
        if (value === undefined) continue;
        search.set(key, String(value));
      }
      const qs = search.toString();
      if (qs) url += `${url.includes('?') ? '&' : '?'}${qs}`;
    }

    const upperMethod = method.toUpperCase();
    const canSendBody = options?.body !== undefined
      && options.body !== null
      && !['GET', 'HEAD'].includes(upperMethod);
    const requestBody = canSendBody
      ? bodyEncoding === 'form'
        ? encodeFormBody(options?.body)
        : JSON.stringify(options?.body)
      : undefined;
    const contentType = bodyEncoding === 'form'
      ? 'application/x-www-form-urlencoded'
      : 'application/json';
    const headers: Record<string, string> = {
      Token: this.token,
      'Content-Type': contentType,
    };
    if (responseType === 'web-action') {
      headers.Origin = new URL(this.serverUrl).origin;
      headers.Referer = `${this.serverUrl}/`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options?.timeout ?? this.timeout);

    if (this.insecure) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

    try {
      const response = await fetch(url, {
        method: upperMethod,
        headers,
        body: requestBody,
        credentials: 'omit',
        // Every request carries an explicit Token header. Never let fetch forward
        // it to a redirect target; API endpoints are expected to be canonical.
        redirect: 'manual',
        signal: controller.signal,
      });

      if (!response.ok) {
        return responseType === 'web-action'
          ? this.handleWebActionHttpError(response, url)
          : this.handleHttpError(response);
      }

      const text = await response.text();
      if (responseType === 'web-action') {
        if (!WEB_ACTION_SUCCESS.test(text)) {
          const location = getWebLocationTarget(text);
          if (isSameOriginAuthRoute(location, url, 'login')) throw new ZentaoError('E1004');
          if (isSameOriginAuthRoute(location, url, 'deny')) throw new ZentaoError('E2006');
          throw new ZentaoError('E5003', { url }, {
            status: response.status,
            statusText: response.statusText,
            serverResponse: text.slice(0, 500),
          });
        }
        return { status: 'success', responseBody: text } as T;
      }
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
      if (error instanceof ZentaoError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new ZentaoError(
          responseType === 'web-action' ? 'E5003' : 'E5001',
          responseType === 'web-action' ? { url } : undefined,
        );
      }
      const msg = (error as Error).message ?? '';
      if (msg.includes('SSL') || msg.includes('TLS') || msg.includes('certificate')) throw new ZentaoError('E5002');
      if (msg.includes('ECONNREFUSED') || msg.includes('ENOTFOUND')) {
        throw new ZentaoError('E1002', { url });
      }
      if (responseType === 'web-action') throw new ZentaoError('E5003', { url });
      if (msg.includes('fetch failed')) throw new ZentaoError('E1002', { url });
      throw error;
    } finally {
      clearTimeout(timer);
      if (this.insecure) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
    }
  }

  private async handleWebActionHttpError(response: Response, url: string): Promise<never> {
    let body = '';
    try { body = await response.text(); } catch { /* keep the known HTTP metadata */ }

    if (response.status === 401) throw new ZentaoError('E1004');
    if (response.status === 403) throw new ZentaoError('E2006');
    if (response.status === 404) throw new ZentaoError('E2002', { object: url });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (isSameOriginAuthRoute(location, url, 'login')) throw new ZentaoError('E1004');
      if (isSameOriginAuthRoute(location, url, 'deny')) throw new ZentaoError('E2006');
    }

    // action::comment() writes before later hooks and response rendering. Any
    // other HTTP result can therefore be post-write and must not invite retry.
    throw new ZentaoError('E5003', { url }, {
      status: response.status,
      statusText: response.statusText,
      serverResponse: body.slice(0, 500),
    });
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
