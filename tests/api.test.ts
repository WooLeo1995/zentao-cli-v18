import { afterEach, describe, expect, it } from 'bun:test';
import { ZentaoClient } from '../src/api/client.js';

const originalFetch = globalThis.fetch;
const webActionSuccessBody = "<html><meta charset='utf-8'/><style>body{background:white}</style><script>if(parent !== window) parent.location.reload(true);\n\n</script>\n";

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('ZentaoClient', () => {
  it('constructs baseUrl correctly with trailing slash', () => {
    const client = new ZentaoClient('https://zentao.example.com/', 'mytoken');
    expect(client.baseUrl).toBe('https://zentao.example.com/api.php/v1');
    expect(client.serverUrl).toBe('https://zentao.example.com');
  });

  it('constructs baseUrl correctly without trailing slash', () => {
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');
    expect(client.baseUrl).toBe('https://zentao.example.com/api.php/v1');
    expect(client.serverUrl).toBe('https://zentao.example.com');
  });

  it('refreshes an expired token and retries a safe read once', async () => {
    const tokens: string[] = [];
    let refreshCount = 0;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const token = new Headers(init?.headers).get('Token') ?? '';
      tokens.push(token);
      return token === 'expired-token'
        ? new Response('{"error":"Unauthorized"}', { status: 401 })
        : new Response('{"id":42}', { status: 200 });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com', 'expired-token', {
      refreshToken: async () => {
        refreshCount += 1;
        return 'fresh-token';
      },
    });

    await expect(client.get('/bugs/42')).resolves.toEqual({ id: 42 });
    expect(tokens).toEqual(['expired-token', 'fresh-token']);
    expect(refreshCount).toBe(1);
  });

  it('stops after one refresh when a safe read is still unauthorized', async () => {
    let requestCount = 0;
    let refreshCount = 0;
    globalThis.fetch = (async () => {
      requestCount += 1;
      return new Response('{"error":"Unauthorized"}', { status: 401 });
    }) as unknown as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com', 'expired-token', {
      refreshToken: async () => {
        refreshCount += 1;
        return 'still-invalid-token';
      },
    });

    await expect(client.get('/bugs/42')).rejects.toMatchObject({ code: '1004' });
    expect(requestCount).toBe(2);
    expect(refreshCount).toBe(1);
  });

  it('shares one token refresh across concurrent safe reads', async () => {
    let refreshCount = 0;
    const tokens: string[] = [];
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const token = new Headers(init?.headers).get('Token') ?? '';
      tokens.push(token);
      return token === 'expired-token'
        ? new Response('{"error":"Unauthorized"}', { status: 401 })
        : new Response('{"ok":true}', { status: 200 });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com', 'expired-token', {
      refreshToken: async () => {
        refreshCount += 1;
        await Promise.resolve();
        return 'fresh-token';
      },
    });

    await expect(Promise.all([client.get('/bugs/1'), client.get('/bugs/2')]))
      .resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(tokens.filter((token) => token === 'expired-token')).toHaveLength(2);
    expect(tokens.filter((token) => token === 'fresh-token')).toHaveLength(2);
    expect(refreshCount).toBe(1);
  });

  it('refreshes during mutation preflight and sends the write only once', async () => {
    const calls: Array<{ method: string; token: string; url: string }> = [];
    let refreshCount = 0;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = String(init?.method ?? 'GET');
      const token = new Headers(init?.headers).get('Token') ?? '';
      calls.push({ method, token, url: String(input) });
      if (method === 'GET' && token === 'expired-token') {
        return new Response('{"error":"Unauthorized"}', { status: 401 });
      }
      return new Response('{"id":42}', { status: method === 'POST' ? 201 : 200 });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com', 'expired-token', {
      refreshToken: async () => {
        refreshCount += 1;
        return 'fresh-token';
      },
    });

    await expect(client.post('/bugs', { title: '登录恢复后创建' })).resolves.toEqual({ id: 42 });
    expect(calls).toEqual([
      { method: 'GET', token: 'expired-token', url: 'https://zentao.example.com/api.php/v1/user' },
      { method: 'POST', token: 'fresh-token', url: 'https://zentao.example.com/api.php/v1/bugs' },
    ]);
    expect(refreshCount).toBe(1);
  });

  it('never replays a mutation after it has been sent', async () => {
    const methods: string[] = [];
    let refreshCount = 0;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = String(init?.method ?? 'GET');
      methods.push(method);
      return method === 'GET'
        ? new Response('{"profile":{"account":"tester"}}', { status: 200 })
        : new Response('{"error":"Unauthorized"}', { status: 401 });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com', 'token', {
      refreshToken: async () => {
        refreshCount += 1;
        return 'fresh-token';
      },
    });

    await expect(client.post('/bugs', { title: '只发一次' })).rejects.toMatchObject({ code: '1004' });
    expect(methods).toEqual(['GET', 'POST']);
    expect(refreshCount).toBe(0);
  });

  it('posts a URL-encoded form to the web action endpoint with the v1 token', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(webActionSuccessBody, {
        status: 200,
        statusText: 'OK',
      });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com/', 'mytoken');
    const response = await client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '中文备注 & + = 完整保留' },
    });

    const headers = new Headers(capturedInit?.headers);
    expect(capturedUrl).toBe('https://zentao.example.com/action-comment-bug-42.html');
    expect(capturedInit?.method).toBe('POST');
    expect(capturedInit?.credentials).toBe('omit');
    expect(capturedInit?.redirect).toBe('manual');
    expect(headers.get('Token')).toBe('mytoken');
    expect(headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(headers.get('Origin')).toBe('https://zentao.example.com');
    expect(headers.get('Referer')).toBe('https://zentao.example.com/');
    expect(headers.get('Cookie')).toBeNull();
    const form = new URLSearchParams(String(capturedInit?.body));
    expect([...form.keys()]).toEqual(['comment']);
    expect(form.get('comment')).toBe('中文备注 & + = 完整保留');
    expect(response).toEqual({ status: 'success', responseBody: webActionSuccessBody });
  });

  it('preserves a ZenTao server subpath for web action requests', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(webActionSuccessBody, { status: 200 });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com/zentao/', 'mytoken');
    await client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '子路径' },
    });

    expect(capturedUrl).toBe('https://zentao.example.com/zentao/action-comment-bug-42.html');
    expect(new Headers(capturedInit?.headers).get('Referer')).toBe('https://zentao.example.com/zentao/');
  });

  it('keeps the default RESTful v1 JSON request unchanged', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(JSON.stringify({ id: 42 }), { status: 200 });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');
    await client.request('PUT', '/bugs/42', { body: { title: '保持 JSON' } });

    const headers = new Headers(capturedInit?.headers);
    expect(capturedUrl).toBe('https://zentao.example.com/api.php/v1/bugs/42');
    expect(headers.get('Token')).toBe('mytoken');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(capturedInit?.body).toBe(JSON.stringify({ title: '保持 JSON' }));
    expect(capturedInit?.redirect).toBe('manual');
  });

  it('keeps an empty successful RESTful v1 response compatible', async () => {
    globalThis.fetch = (async () => new Response('', { status: 200, statusText: 'OK' })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('DELETE', '/bugs/42')).resolves.toEqual({});
  });

  it('rejects an empty successful response from a web action endpoint', async () => {
    globalThis.fetch = (async () => new Response('', { status: 200, statusText: 'OK' })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '5003' });
  });

  it('maps a 200 login redirect page to an expired token error', async () => {
    globalThis.fetch = (async () => new Response("<html><meta charset='utf-8'/><style>body{background:white}</style><script>self.location='/user-login.html';\n</script>\n", {
      status: 200,
      statusText: 'OK',
    })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '1004' });
  });

  it('maps a 200 permission redirect page to a permission error', async () => {
    globalThis.fetch = (async () => new Response("<html><meta charset='utf-8'/><style>body{background:white}</style><script>self.location='/user-deny.html';\n</script>\n", {
      status: 200,
      statusText: 'OK',
    })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '2006' });
  });

  it('does not follow redirects for a web action request', async () => {
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      capturedInit = init;
      return new Response('', {
        status: 302,
        headers: { Location: 'https://sso.example.com/login' },
      });
    }) as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '5003' });
    expect(capturedInit?.redirect).toBe('manual');
  });

  it('maps a same-origin GET-style login redirect to an expired token error', async () => {
    globalThis.fetch = (async () => new Response('', {
      status: 302,
      headers: { Location: '/index.php?m=user&f=login' },
    })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '1004' });
  });

  it('does not treat a cross-origin login redirect as token expiry', async () => {
    globalThis.fetch = (async () => new Response('', {
      status: 302,
      headers: { Location: 'https://untrusted.example.com/user-login.html' },
    })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '5003' });
  });

  it('keeps a 5xx web action response uncertain even when its body mentions login', async () => {
    globalThis.fetch = (async () => new Response("<script>self.location='/user-login.html';</script>", {
      status: 500,
      statusText: 'Internal Server Error',
    })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '5003' });
  });

  it('treats a web action HTTP 5xx response as an indeterminate write', async () => {
    globalThis.fetch = (async () => new Response('temporary server failure', {
      status: 500,
      statusText: 'Internal Server Error',
    })) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({
      code: '5003',
      message: expect.stringContaining('https://zentao.example.com/action-comment-bug-42.html'),
      details: {
        status: 500,
        statusText: 'Internal Server Error',
        serverResponse: 'temporary server failure',
      },
    });
  });

  it('reports an indeterminate outcome when a web action times out', async () => {
    globalThis.fetch = (async () => {
      throw new DOMException('aborted', 'AbortError');
    }) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({
      code: '5003',
      message: expect.stringContaining('https://zentao.example.com/action-comment-bug-42.html'),
    });
  });

  it('keeps the timeout active while reading a web action response body', async () => {
    globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: () => new Promise<string>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'));
        }, { once: true });
      }),
    } as Response)) as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken', { timeout: 10 });

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({
      code: '5003',
      message: expect.stringContaining('https://zentao.example.com/action-comment-bug-42.html'),
    });
  });

  it('reports an indeterminate outcome for ambiguous web action transport failures', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({
      code: '5003',
      message: expect.stringContaining('https://zentao.example.com/action-comment-bug-42.html'),
    });
  });

  it('reports the actual web action URL when the connection is refused', async () => {
    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com/zentao', 'mytoken');

    await expect(client.request('POST', '/action-comment-bug-42.html', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      body: { comment: '备注' },
    })).rejects.toMatchObject({
      code: '1002',
      message: expect.stringContaining('https://zentao.example.com/zentao/action-comment-bug-42.html'),
    });
  });

  it('rejects near-miss web action responses', async () => {
    const responses = [
      '<html>unexpected page</html>',
      "<html><meta charset='utf-8'/><style>body{background:white}</style><script>if(parent !== window) parent.location.reload(false);</script>",
      "<html><meta charset='utf-8'/><style>body{background:white}</style><script>parent.location.reload(true);</script>",
      `${webActionSuccessBody}<script>unexpected()</script>`,
    ];
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    for (const body of responses) {
      globalThis.fetch = (async () => new Response(body, { status: 200 })) as unknown as typeof fetch;
      await expect(client.request('POST', '/action-comment-bug-42.html', {
        endpointBase: 'server',
        bodyEncoding: 'form',
        responseType: 'web-action',
        body: { comment: '备注' },
      })).rejects.toMatchObject({ code: '5003' });
    }
  });
});
