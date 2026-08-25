# Bug 纯备注兼容 Implementation Plan

> **已由 2026-08-25 的官方源码复核纠正：** 本文后续历史步骤中的
> `/api.php?m=action&f=comment...` 不能仅使用现有 v1 Token 调用，因为 ZenTao
> 17.6 legacy API 入口还要求 `code` 与签名 `token`。当前实现契约以
> [`../specs/2026-08-19-bug-comment-design.md`](../specs/2026-08-19-bug-comment-design.md)
> 为准：使用 `/action-comment-bug-{id}.html`、表单正文、v1 `Token`、同源
> `Referer`、禁止 Token 重定向和写后操作历史校验。以下内容仅保留为历史计划，不得直接执行。

**Goal:** 让 CLI 与 MCP 复用现有 RESTful v1 Token，通过禅道 17.6 Web action 接口为指定 Bug 新增纯 `Commented` 备注。

**Architecture:** 在模块动作元数据中声明请求基址、请求体编码和 Web action 响应模式。通用解析器完成 ID、请求体和非空校验，客户端发送同源 Referer、禁止 Token 重定向并严格验证官方成功脚本；执行器通过写前 Bug 可见性/当前用户读取和写后 `Commented` 操作记录读取尽力确认结果。默认 RESTful v1 URL、JSON 编解码和响应数据行为保持不变。

**Tech Stack:** TypeScript 5、Bun 1.3.14、Commander 13、Zod 4、MCP SDK 1.29、原生 `fetch`/`URLSearchParams`。

## Global Constraints

- 兼容目标为禅道 17.6，认证必须复用现有 `POST /api.php/v1/tokens` 得到的 v1 Token。
- 备注请求必须为 `POST <server>/action-comment-bug-<id>.html`。
- 备注请求必须使用 `Token` 请求头、同源 Referer 和 `application/x-www-form-urlencoded` 请求体。
- 只发送 `comment`；纯文本备注不发送仅用于临时图片关联的 `uid`。
- 只有官方 `parent.location.reload(true)` Web action 响应可判定为成功。
- 最终成功还必须由写后 Bug 操作历史中唯一新增、内容一致且 actor 匹配的 `Commented` 记录确认。
- 成功操作只能新增 `Commented` 记录，不得修改 Bug 状态、负责人或指派时间。
- 未声明新传输元数据的现有动作必须继续使用 `<server>/api.php/v1` 和 `application/json`；所有显式 Token 请求统一拒绝自动重定向。
- `comment` 缺失、为空或仅包含空白字符时，必须在网络请求发出前返回参数错误。
- 不新增运行时依赖，不修改禅道服务端路由或源码，不扩展到其他业务对象。
- 自动化测试不得连接或修改真实禅道数据；真实环境写入必须等待用户提供可写测试 Bug ID，并明确授权一次备注写入。
- 保留未跟踪的 `package-lock.json` 和 `release/`，不得加入本功能提交。

## File Structure

- `src/types/api.ts`：定义请求基址、请求体编码以及客户端请求选项。
- `src/types/module.ts`：允许模块动作声明传输元数据。
- `src/api/client.ts`：选择 RESTful v1 或服务器根地址，并序列化 JSON/表单请求体。
- `src/modules/resolver.ts`：解析动作参数并执行通用字符串 `minLength` 校验。
- `src/modules/registry.ts`：注册 Bug `comment` 动作及其表单 schema。
- `src/modules/executor.ts`：将动作传输元数据透传给 API 客户端。
- `src/commands/module-handler.ts`：在 Markdown 模式调用现有动作成功渲染器，JSON/raw 行为不变。
- `tests/api.test.ts`：验证 URL、Token、Content-Type、表单编码、非法响应及 v1 JSON 回归。
- `tests/executor.test.ts`：验证 CLI/MCP 共用的解析、非空校验和执行器透传。
- `tests/modules.test.ts`：验证 Bug `comment` 注册元数据。
- `tests/help.test.ts`：验证 CLI 模块帮助与动作帮助自动包含 `comment`。
- `tests/module-handler.test.ts`：验证 Markdown 成功提示以及 raw 原始响应保留。
- `tests/mcp-tools.test.ts`：验证 `zentao_bug` 的 MCP action 枚举自动包含 `comment`。

---

### Task 1: 通用请求传输元数据与 API 客户端

**Files:**
- Modify: `src/types/api.ts:16-20`
- Modify: `src/types/module.ts:1-45`
- Modify: `src/api/client.ts:9-118`
- Test: `tests/api.test.ts`

**Interfaces:**
- Produces: `RequestEndpointBase = 'v1' | 'server'`
- Produces: `RequestBodyEncoding = 'json' | 'form'`
- Produces: `RequestOptions.endpointBase?: RequestEndpointBase`
- Produces: `RequestOptions.bodyEncoding?: RequestBodyEncoding`
- Produces: `ModuleAction.endpointBase?: RequestEndpointBase`
- Produces: `ModuleAction.bodyEncoding?: RequestBodyEncoding`
- Preserves: `ZentaoClient.baseUrl` 仍为规范化后的 `<server>/api.php/v1`
- Produces: `ZentaoClient.serverUrl` 为去除尾部斜杠后的服务器根地址

- [ ] **Step 1: 为客户端根地址和两种编码行为编写失败测试**

将 `tests/api.test.ts` 扩展为以下测试结构，保留现有两个 `baseUrl` 用例，并增加表单、默认 JSON、空响应和 HTML 响应用例：

```ts
import { afterEach, describe, expect, it } from 'bun:test';
import { ZentaoClient } from '../src/api/client.js';

const originalFetch = globalThis.fetch;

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

  it('posts a URL-encoded form to the server endpoint with the v1 token', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedInit = init;
      return new Response(JSON.stringify({ status: 'success', data: 987 }), {
        status: 200,
        statusText: 'OK',
      });
    }) as typeof fetch;

    const client = new ZentaoClient('https://zentao.example.com/', 'mytoken');
    const response = await client.request('POST', '/api.php?m=action&f=comment&objectType=bug&objectID=42', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      body: { comment: '中文备注 & + = 完整保留' },
    });

    const headers = new Headers(capturedInit?.headers);
    expect(capturedUrl).toBe('https://zentao.example.com/api.php?m=action&f=comment&objectType=bug&objectID=42');
    expect(capturedInit?.method).toBe('POST');
    expect(headers.get('Token')).toBe('mytoken');
    expect(headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(new URLSearchParams(String(capturedInit?.body)).get('comment')).toBe('中文备注 & + = 完整保留');
    expect(response).toEqual({ status: 'success', data: 987 });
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
  });

  it('rejects an empty successful response from a legacy endpoint', async () => {
    globalThis.fetch = (async () => new Response('', { status: 200, statusText: 'OK' })) as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/api.php?m=action&f=comment&objectType=bug&objectID=42', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '2008' });
  });

  it('rejects a non-JSON successful response from a legacy endpoint', async () => {
    globalThis.fetch = (async () => new Response('<html>login</html>', {
      status: 200,
      statusText: 'OK',
    })) as typeof fetch;
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');

    await expect(client.request('POST', '/api.php?m=action&f=comment&objectType=bug&objectID=42', {
      endpointBase: 'server',
      bodyEncoding: 'form',
      body: { comment: '备注' },
    })).rejects.toMatchObject({ code: '2008' });
  });
});
```

- [ ] **Step 2: 运行客户端测试并确认新用例失败**

Run: `bun test tests/api.test.ts`

Expected: FAIL，错误至少包含 `serverUrl` 不存在，或 `endpointBase` / `bodyEncoding` 不是 `RequestOptions` 的已知属性；原有两个 `baseUrl` 用例继续通过。

- [ ] **Step 3: 增加共享传输类型和动作元数据**

在 `src/types/api.ts` 中，将请求选项定义替换为：

```ts
export type RequestEndpointBase = 'v1' | 'server';
export type RequestBodyEncoding = 'json' | 'form';

export interface RequestOptions {
  query?: Record<string, string | number>;
  body?: unknown;
  timeout?: number;
  endpointBase?: RequestEndpointBase;
  bodyEncoding?: RequestBodyEncoding;
}
```

在 `src/types/module.ts` 顶部导入共享类型：

```ts
import type { Pager, RequestBodyEncoding, RequestEndpointBase } from './api.js';
```

在 `ModuleAction` 的 `path` 后增加：

```ts
  endpointBase?: RequestEndpointBase;
  bodyEncoding?: RequestBodyEncoding;
```

- [ ] **Step 4: 实现服务器根地址选择和表单编码**

在 `src/api/client.ts` 中增加表单序列化辅助函数：

```ts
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
```

将客户端地址字段和构造函数改为：

```ts
export class ZentaoClient {
  readonly serverUrl: string;
  readonly baseUrl: string;
  private token: string;
  private timeout: number;
  private insecure: boolean;

  constructor(serverUrl: string, token: string, options?: ClientOptions) {
    this.serverUrl = serverUrl.replace(/\/+$/, '');
    this.baseUrl = `${this.serverUrl}/api.php/v1`;
    this.token = token;
    this.timeout = options?.timeout ?? 10000;
    this.insecure = options?.insecure ?? false;
  }
```

将 `request()` 中 URL、请求头、请求体和空响应处理改为以下逻辑，`handleHttpError()` 及连接错误映射保持原样：

```ts
    const endpointBase = options?.endpointBase ?? 'v1';
    const bodyEncoding = options?.bodyEncoding ?? 'json';
    const requestBase = endpointBase === 'server' ? this.serverUrl : this.baseUrl;
    let url = `${requestBase}${path}`;
    if (options?.query) {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(options.query)) {
        if (value === undefined) continue;
        search.set(key, String(value));
      }
      const qs = search.toString();
      if (qs) url += `?${qs}`;
    }

    const upperMethod = method.toUpperCase();
    const canSendBody = Boolean(options?.body) && !['GET', 'HEAD'].includes(upperMethod);
    const requestBody = canSendBody
      ? bodyEncoding === 'form'
        ? encodeFormBody(options?.body)
        : JSON.stringify(options?.body)
      : undefined;
    const contentType = bodyEncoding === 'form'
      ? 'application/x-www-form-urlencoded'
      : 'application/json';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options?.timeout ?? this.timeout);

    if (this.insecure) process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

    try {
      const response = await fetch(url, {
        method: upperMethod,
        headers: { Token: this.token, 'Content-Type': contentType },
        body: requestBody,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!response.ok) return this.handleHttpError(response);

      const text = await response.text();
      if (!text) {
        if (endpointBase === 'server') {
          throw new ZentaoError('E2008', {
            url,
            status: response.status.toString(),
            statusText: response.statusText,
            serverResponse: '',
          });
        }
        return {} as T;
      }
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ZentaoError('E2008', {
          url,
          status: response.status.toString(),
          statusText: response.statusText,
          serverResponse: endpointBase === 'server' ? text.slice(0, 500) : text,
        });
      }
```

- [ ] **Step 5: 运行客户端测试、类型检查并确认通过**

Run: `bun test tests/api.test.ts && bun run typecheck`

Expected: `tests/api.test.ts` 全部 PASS，`tsc --noEmit` 退出码为 0。

- [ ] **Step 6: 提交通用客户端能力**

```bash
git add src/types/api.ts src/types/module.ts src/api/client.ts tests/api.test.ts
git commit -m "feat: support legacy form API requests"
```

---

### Task 2: 请求体非空字符串校验

**Files:**
- Modify: `src/modules/resolver.ts:149-222`
- Test: `tests/executor.test.ts`

**Interfaces:**
- Consumes: `ModuleAction.requestBody.schema.properties[*].minLength`
- Produces: `resolveModuleCommand()` 对字符串按 `trim()` 后的长度执行 `minLength` 校验
- Preserves: 数字、数组、默认值和现有必填字段解析行为

- [ ] **Step 1: 为 CLI 参数、MCP params 和空白备注编写失败测试**

在 `tests/executor.test.ts` 的 `testModule.actions` 中增加动作：

```ts
    {
      name: 'comment',
      type: 'action',
      method: 'post',
      path: '/api.php?m=action&f=comment&objectType=bug&objectID={bugID}',
      endpointBase: 'server',
      bodyEncoding: 'form',
      resultType: 'object',
      pathParams: { bugID: 'Bug ID' },
      requestBody: {
        type: 'object',
        schema: {
          type: 'object',
          required: ['comment'],
          properties: {
            comment: { type: 'string', minLength: 1, description: '备注内容' },
          },
        },
      },
    },
```

在 `describe('resolveModuleCommand')` 中增加：

```ts
  it('resolves a comment from CLI arguments', () => {
    const cmd = resolveModuleCommand(testModule, 'comment', {}, [
      '42',
      '--comment=中文备注 & + = 完整保留',
    ]);
    expect(cmd.path).toBe('/api.php?m=action&f=comment&objectType=bug&objectID=42');
    expect(cmd.data).toEqual({ comment: '中文备注 & + = 完整保留' });
  });

  it('resolves a comment from MCP params', () => {
    const cmd = resolveModuleCommand(testModule, 'comment', {
      params: JSON.stringify({ comment: 'MCP 备注' }),
    }, ['42']);
    expect(cmd.data).toEqual({ comment: 'MCP 备注' });
  });

  it('rejects a missing comment', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {}, ['42']))
      .toThrow('选项 comment 的值无效');
  });

  it('rejects an empty comment', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {}, ['42', '--comment=']))
      .toThrow('选项 comment 的值无效');
  });

  it('rejects a whitespace-only comment', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {}, ['42', '--comment=   ']))
      .toThrow('选项 comment 的值无效');
  });
```

- [ ] **Step 2: 运行解析器测试并确认空字符串用例失败**

Run: `bun test tests/executor.test.ts`

Expected: CLI/MCP 的非空备注解析用例 PASS；空字符串和纯空白字符串用例 FAIL，因为当前解析器只校验 `undefined`。

- [ ] **Step 3: 在通用 schema 校验中支持 `minLength`**

将 `src/modules/resolver.ts` 中局部 `schema.properties` 类型扩展为：

```ts
            properties?: Record<string, {
                description: string;
                defaultValue: unknown;
                required?: boolean;
                type?: string;
                minLength?: number;
                items?: {type: string};
            }>;
```

在必填校验之后、数字转换之前增加：

```ts
            if (typeof value === 'string' && prop.minLength !== undefined) {
                const actualLength = value.trim().length;
                if (actualLength < prop.minLength) {
                    throw new ZentaoError('E2009', {
                        option: key,
                        reason: `长度不得少于 ${prop.minLength} 个非空白字符`,
                    });
                }
            }
```

- [ ] **Step 4: 运行解析器测试和类型检查并确认通过**

Run: `bun test tests/executor.test.ts && bun run typecheck`

Expected: `tests/executor.test.ts` 全部 PASS，`tsc --noEmit` 退出码为 0；测试期间不调用 `fetch`。

- [ ] **Step 5: 提交通用参数校验**

```bash
git add src/modules/resolver.ts tests/executor.test.ts
git commit -m "feat: validate non-empty action fields"
```

---

### Task 3: 注册 Bug comment 并贯通 CLI、MCP 和执行器

**Files:**
- Modify: `src/modules/registry.ts:180-235`
- Modify: `src/modules/executor.ts:40-50`
- Modify: `src/commands/module-handler.ts:1-105`
- Modify: `tests/executor.test.ts`
- Modify: `tests/modules.test.ts`
- Create: `tests/help.test.ts`
- Create: `tests/module-handler.test.ts`
- Create: `tests/mcp-tools.test.ts`

**Interfaces:**
- Consumes: `RequestOptions.endpointBase` 和 `RequestOptions.bodyEncoding`
- Produces: Bug 扩展动作 `comment`
- Produces: CLI `zentao bug comment <id> --comment="备注"`
- Produces: MCP `zentao_bug` 的 `action: 'comment'` 与 `params.comment`
- Produces: CLI Markdown 输出 `添加Bug备注成功`
- Preserves: 成功响应中的 `status` 和操作记录 ID 保留在 `rawResponse`

- [ ] **Step 1: 为注册表和执行器透传编写失败测试**

在 `tests/modules.test.ts` 中增加：

```ts
  it('registers the Bug comment action for the legacy form endpoint', () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    const comment = bug?.actions.find((action) => action.name === 'comment');

    expect(comment).toMatchObject({
      name: 'comment',
      type: 'action',
      method: 'post',
      path: '/api.php?m=action&f=comment&objectType=bug&objectID={bugID}',
      endpointBase: 'server',
      bodyEncoding: 'form',
      pathParams: { bugID: 'Bug ID' },
      requestBody: {
        schema: {
          required: ['comment'],
          properties: {
            comment: { type: 'string', minLength: 1 },
          },
        },
      },
    });
  });
```

在 `tests/executor.test.ts` 顶部增加导入：

```ts
import type { ZentaoClient } from '../src/api/client.js';
import { DEFAULT_CONFIG } from '../src/config/defaults.js';
import { executeModuleCommand } from '../src/modules/executor.js';
import { MODULES } from '../src/modules/registry.js';
import type { RequestOptions } from '../src/types/index.js';
```

在文件末尾增加执行器契约测试：

```ts
describe('executeModuleCommand', () => {
  it('passes legacy transport metadata and preserves the action response', async () => {
    const calls: Array<{ method: string; path: string; options?: RequestOptions }> = [];
    const rawResponse = { status: 'success', data: 987 };
    const client = {
      request: async (method: string, path: string, options?: RequestOptions) => {
        calls.push({ method, path, options });
        return rawResponse;
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const execution = await executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=执行器备注'],
      {},
      DEFAULT_CONFIG,
    );

    expect(calls).toEqual([{
      method: 'post',
      path: '/api.php?m=action&f=comment&objectType=bug&objectID=42',
      options: {
        query: {},
        body: { comment: '执行器备注' },
        endpointBase: 'server',
        bodyEncoding: 'form',
      },
    }]);
    expect(execution.rawResponse).toEqual(rawResponse);
    expect(execution.data).toEqual(rawResponse);
  });
});
```

- [ ] **Step 2: 为 CLI 帮助自动暴露 comment 编写失败测试**

创建 `tests/help.test.ts`：

```ts
import { describe, expect, it, spyOn } from 'bun:test';
import { showModuleActionHelp, showModuleHelp } from '../src/commands/module-handler.js';
import { MODULES } from '../src/modules/registry.js';

function captureHelp(run: () => void): string {
  const lines: string[] = [];
  const log = spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    lines.push(args.map(String).join(' '));
  });
  try {
    run();
  } finally {
    log.mockRestore();
  }
  return lines.join('\n');
}

describe('Bug comment help', () => {
  it('lists comment in Bug module help', () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const output = captureHelp(() => showModuleHelp(bug!));
    expect(output).toContain('zentao bug comment <id> [--key=value ...]');
    expect(output).toContain('添加Bug备注');
  });

  it('shows the required comment field in action help', () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    const comment = bug?.actions.find((action) => action.name === 'comment');
    expect(bug).toBeDefined();
    expect(comment).toBeDefined();

    const output = captureHelp(() => showModuleActionHelp(bug!, comment!));
    expect(output).toContain('HTTP: POST /api.php?m=action&f=comment&objectType=bug&objectID={bugID}');
    expect(output).toContain('--comment <string>');
    expect(output).toContain('(必填)');
  });
});
```

- [ ] **Step 3: 为 MCP action 枚举自动暴露 comment 编写失败测试**

创建 `tests/mcp-tools.test.ts`：

```ts
import { describe, expect, it } from 'bun:test';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerModuleTools } from '../src/mcp/tools.js';
import type { AuthProvider } from '../src/mcp/server.js';

type ActionSchema = {
  safeParse(value: unknown): { success: boolean };
};

describe('MCP module tools', () => {
  it('includes comment in the zentao_bug action enum', () => {
    const schemas = new Map<string, Record<string, unknown>>();
    const server = {
      tool: (...args: unknown[]) => {
        const [name, , schema] = args;
        schemas.set(String(name), schema as Record<string, unknown>);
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
  });
});
```

- [ ] **Step 4: 为 Markdown 成功提示和 raw 原始响应编写失败测试**

创建 `tests/module-handler.test.ts`：

```ts
import { describe, expect, it, spyOn } from 'bun:test';
import type { ZentaoClient } from '../src/api/client.js';
import { handleModuleCommand } from '../src/commands/module-handler.js';
import { MODULES } from '../src/modules/registry.js';
import type { Profile } from '../src/types/index.js';

const profile: Profile = {
  server: 'https://zentao.example.com',
  account: 'tester',
  token: 'test-token',
  loginTime: '2026-08-19T00:00:00.000Z',
  lastUsedTime: '2026-08-19T00:00:00.000Z',
};

function createClient(): ZentaoClient {
  return {
    request: async () => ({ status: 'success', data: 987 }),
  } as unknown as ZentaoClient;
}

async function captureOutput(run: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const log = spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    lines.push(args.map(String).join(' '));
  });
  try {
    await run();
  } finally {
    log.mockRestore();
  }
  return lines.join('\n');
}

describe('Bug comment output', () => {
  it('uses the existing action renderer for Markdown output', async () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const output = await captureOutput(() => handleModuleCommand(
      createClient(),
      bug!,
      'comment',
      ['42', '--comment=渲染测试'],
      profile,
      { format: 'markdown' },
    ));

    expect(output).toBe('添加Bug备注成功');
  });

  it('preserves status and action id in raw output', async () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const output = await captureOutput(() => handleModuleCommand(
      createClient(),
      bug!,
      'comment',
      ['42', '--comment=原始响应测试'],
      profile,
      { format: 'raw' },
    ));

    expect(JSON.parse(output)).toEqual({ status: 'success', data: 987 });
  });
});
```

- [ ] **Step 5: 运行新契约测试并确认失败原因是 comment 尚未注册**

Run: `bun test tests/modules.test.ts tests/executor.test.ts tests/help.test.ts tests/module-handler.test.ts tests/mcp-tools.test.ts`

Expected: FAIL；注册表找不到 `comment`，CLI 帮助不包含 `comment`，MCP Zod 枚举拒绝 `comment`，执行器测试报不支持的动作。

- [ ] **Step 6: 在 Bug 模块注册纯备注动作**

在 `src/modules/registry.ts` 的 Bug 描述末尾增加“添加Bug备注”，并在 `activate` 动作之后增加：

```ts
      {
        name: 'comment',
        type: 'action',
        method: 'post',
        path: '/api.php?m=action&f=comment&objectType=bug&objectID={bugID}',
        endpointBase: 'server',
        bodyEncoding: 'form',
        display: '添加Bug备注',
        description: '新增纯 Commented 备注，不修改Bug状态、负责人或指派时间',
        resultType: 'object',
        pathParams: { bugID: 'Bug ID' },
        requestBody: {
          type: 'object',
          required: true,
          schema: {
            type: 'object',
            required: ['comment'],
            properties: {
              comment: {
                type: 'string',
                minLength: 1,
                description: '非空备注内容',
                required: true,
              },
            },
          },
        },
        render: 'action',
      },
```

- [ ] **Step 7: 由执行器透传动作传输元数据**

在 `src/modules/executor.ts` 的 `client.request()` 选项中增加：

```ts
    const rawResponse = await client.request(command.action.method, command.path, {
        query: command.query,
        body: command.data,
        endpointBase: command.action.endpointBase,
        bodyEncoding: command.action.bodyEncoding,
    }) as Record<string, unknown>;
```

- [ ] **Step 8: 将现有动作渲染器接入 Markdown 输出**

在 `src/commands/module-handler.ts` 中补充类型和渲染器导入：

```ts
import type {
    ModuleActionResultRender,
    OutputFormat,
} from '../types/index.js';
import { moduleActionResultRenders } from '../modules/renders.js';
```

在 `renderModuleExecution()` 前增加渲染器解析函数：

```ts
function resolveActionRenderer(
    action: ModuleAction,
    format: OutputFormat,
): ModuleActionResultRender | undefined {
    if (!action.render) return undefined;
    if (typeof action.render === 'function') return action.render;
    if (typeof action.render === 'string') return moduleActionResultRenders[action.render];
    return action.render[format];
}
```

在 `renderModuleExecution()` 的 raw 分支之后、list/get 分支之前增加：

```ts
    if (format === 'markdown') {
        const renderer = resolveActionRenderer(command.action, format);
        if (renderer) {
            const output = renderer(execution.data, format, command.action);
            if (output) console.log(output);
            return;
        }
    }
```

该分支只处理 Markdown；原有 raw 分支继续输出 `execution.rawResponse`，JSON 与 MCP 继续保留结构化响应。

- [ ] **Step 9: 运行注册表、解析器、执行器、CLI 和 MCP 契约测试**

Run: `bun test tests/modules.test.ts tests/executor.test.ts tests/help.test.ts tests/module-handler.test.ts tests/mcp-tools.test.ts`

Expected: 所有用例 PASS；测试中的伪客户端和伪 MCP Server 不触发认证或真实网络请求。

- [ ] **Step 10: 提交 Bug comment 功能**

```bash
git add src/modules/registry.ts src/modules/executor.ts src/commands/module-handler.ts tests/modules.test.ts tests/executor.test.ts tests/help.test.ts tests/module-handler.test.ts tests/mcp-tools.test.ts
git commit -m "feat: add pure Bug comment action"
```

---

### Task 4: 全量回归与无写入验收

**Files:**
- Verify: `src/**/*.ts`
- Verify: `tests/**/*.test.ts`
- Verify: `dist/`

**Interfaces:**
- Verifies: CLI 与 MCP 暴露同一个 `comment` 动作定义
- Verifies: 默认 RESTful v1 请求未发生 URL、请求头或 JSON 请求体回归
- Verifies: 验证过程不连接真实禅道环境

- [ ] **Step 1: 运行全量自动化测试**

Run: `bun test`

Expected: 所有测试 PASS，输出为 `0 fail`。

- [ ] **Step 2: 运行 TypeScript 类型检查**

Run: `bun run typecheck`

Expected: `tsc --noEmit` 退出码为 0，无类型错误。

- [ ] **Step 3: 构建发布产物**

Run: `bun run build`

Expected: 构建退出码为 0，生成或更新 `dist/`；不得修改或打包未跟踪的 `package-lock.json` 和 `release/`。

- [ ] **Step 4: 验证 CLI 模块帮助和动作帮助，不执行认证或写入**

Run: `bun run src/index.ts bug --help`

Expected: 输出包含 `zentao bug comment <id> [--key=value ...]` 和 `添加Bug备注`。

Run: `bun run src/index.ts bug comment --help`

Expected: 输出包含：

```text
HTTP: POST /api.php?m=action&f=comment&objectType=bug&objectID={bugID}
--comment <string>
(必填)
```

- [ ] **Step 5: 检查提交范围和文本错误**

Run: `git diff --check HEAD~2..HEAD && git status --short`

Expected: `git diff --check` 无输出且退出码为 0；状态中没有本功能未提交改动，只允许保留用户原有的 `?? package-lock.json` 和 `?? release/`。

## 真实环境验收门禁

以下步骤不属于默认自动执行范围。只有用户提供可写测试 Bug ID，并明确授权一次备注写入后，才可执行：

1. 写入前读取 Bug，记录状态、负责人和指派时间。
2. 执行一次 `zentao bug comment <id> --comment="经授权的验收备注" --format=raw`。
3. 确认响应包含成功状态和操作记录 ID。
4. 在禅道操作历史中确认新增 `Commented`，备注内容完整。
5. 再次读取 Bug，确认状态、负责人和指派时间均未变化。
