import { describe, it, expect } from 'bun:test';
import type { ZentaoClient } from '../src/api/client.js';
import { DEFAULT_CONFIG } from '../src/config/defaults.js';
import { ZentaoError } from '../src/errors.js';
import { executeModuleCommand } from '../src/modules/executor.js';
import { MODULES } from '../src/modules/registry.js';
import { resolveModuleCommand } from '../src/modules/resolver.js';
import type { ModuleDefinition, RequestOptions } from '../src/types/index.js';

const testModule: ModuleDefinition = {
  name: 'bug',
  display: 'Bug',
  actions: [
    {
      name: 'list',
      type: 'list',
      method: 'get',
      path: '/bugs',
      resultType: 'list',
      pagerGetter: { pageID: 'page', recPerPage: 'limit', recTotal: 'total' },
      resultGetter: 'bugs',
      params: [{ name: 'product', required: false, type: 'number' }],
    },
    {
      name: 'get',
      type: 'get',
      method: 'get',
      path: '/bugs/{bugID}',
      resultType: 'object',
      pathParams: { bugID: 'Bug ID' },
    },
    {
      name: 'comment',
      type: 'action',
      method: 'post',
      path: '/action-comment-bug-{bugID}.html',
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      resultType: 'object',
      pathParams: { bugID: 'Bug ID' },
      requestBody: {
        type: 'object',
        schema: {
          type: 'object',
          required: ['comment'],
          additionalProperties: false,
          properties: {
            comment: {
              type: 'string',
              minLength: 1,
              not: { enum: ['0'] },
              description: '备注内容',
            },
          },
        },
      },
    },
  ],
};

describe('resolveModuleCommand', () => {
  it('resolves list action', () => {
    const cmd = resolveModuleCommand(testModule, 'list', {}, []);
    expect(cmd.action.type).toBe('list');
    expect(cmd.path).toBe('/bugs');
  });

  it('resolves get action with id', () => {
    const cmd = resolveModuleCommand(testModule, 'get', { id: '42' }, []);
    expect(cmd.action.type).toBe('get');
    expect(cmd.path).toBe('/bugs/42');
    expect(cmd.id).toBe(42);
  });

  it('resolves a comment from CLI arguments', () => {
    const cmd = resolveModuleCommand(testModule, 'comment', {}, [
      '42',
      '--comment=中文备注 & + = 完整保留',
    ]);
    expect(cmd.path).toBe('/action-comment-bug-42.html');
    expect(cmd.data).toEqual({ comment: '中文备注 & + = 完整保留' });
  });

  it('preserves multiline comments from CLI arguments', () => {
    const cmd = resolveModuleCommand(testModule, 'comment', {}, [
      '42',
      '--comment=第一行\n第二行',
    ]);
    expect(cmd.data).toEqual({ comment: '第一行\n第二行' });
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

  it('rejects a non-string comment when minLength is declared', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {
      params: JSON.stringify({ comment: { text: 'not a string' } }),
    }, ['42'])).toThrow('选项 comment 的值类型必须为 string');
  });

  it('keeps numeric-looking CLI comments as text', () => {
    const cmd = resolveModuleCommand(testModule, 'comment', {}, ['42', '--comment=1']);
    expect(cmd.data).toEqual({ comment: '1' });
  });

  it('rejects the exact string zero that ZenTao treats as empty', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {}, ['42', '--comment=0']))
      .toThrow('选项 comment 的值无效');
  });

  it('keeps boolean-looking CLI comments as text', () => {
    const cmd = resolveModuleCommand(testModule, 'comment', {}, ['42', '--comment=true']);
    expect(cmd.data).toEqual({ comment: 'true' });
  });

  it('rejects a non-string comment from MCP params', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {
      params: JSON.stringify({ comment: 1 }),
    }, ['42'])).toThrow('选项 comment 的值类型必须为 string');
  });

  it('rejects uid and other fields supplied through data', () => {
    expect(() => resolveModuleCommand(testModule, 'comment', {
      data: JSON.stringify({ comment: '备注', uid: 'must-not-be-sent' }),
    }, ['42'])).toThrow('选项 uid 的值无效');
  });
});

describe('executeModuleCommand', () => {
  it('passes web action transport metadata and preserves the action response', async () => {
    const calls: Array<{ method: string; path: string; options?: RequestOptions }> = [];
    const rawResponse = { status: 'success', responseBody: '<script>reload</script>' };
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
            ? { actions: [{ id: 100, action: 'opened' }] }
            : { actions: [{ id: 100, action: 'opened' }, { id: 101, action: 'commented', actor: '测试用户', comment: '执行器备注' }] };
        }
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

    expect(calls).toEqual([
      { method: 'get', path: '/bugs/42', options: undefined },
      { method: 'get', path: '/user', options: undefined },
      {
        method: 'post',
        path: '/action-comment-bug-42.html',
        options: {
          query: {},
          body: { comment: '执行器备注' },
          endpointBase: 'server',
          bodyEncoding: 'form',
          responseType: 'web-action',
        },
      },
      { method: 'get', path: '/bugs/42', options: undefined },
    ]);
    const verifiedResponse = { ...rawResponse, verifiedActionID: 101 };
    expect(execution.rawResponse).toEqual(verifiedResponse);
    expect(execution.data).toEqual(verifiedResponse);
  });

  it('does not post when the Bug preflight read is denied', async () => {
    const methods: string[] = [];
    const client = {
      request: async (method: string) => {
        methods.push(method);
        throw new Error('Bug is not visible');
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=不可见Bug'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toThrow('Bug is not visible');
    expect(methods).toEqual(['get']);
  });

  it('reports an indeterminate result when no new Commented action is visible', async () => {
    const client = {
      request: async (method: string, path: string) => {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        return method.toLowerCase() === 'get'
          ? { actions: [{ id: 100, action: 'opened' }] }
          : { status: 'success', responseBody: '<script>reload</script>' };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=验证失败'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toMatchObject({ code: '2011' });
  });

  it('does not accept another concurrent comment as verification', async () => {
    let readCount = 0;
    const client = {
      request: async (method: string, path: string) => {
        if (method.toLowerCase() !== 'get') {
          return { status: 'success', responseBody: '<script>reload</script>' };
        }
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        readCount += 1;
        return readCount === 1
          ? { actions: [] }
          : { actions: [{ id: 101, action: 'commented', actor: '其他用户', comment: '其他人的并发备注' }] };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=我的备注'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toMatchObject({ code: '2011' });
  });

  it('does not accept another actor posting the same comment as verification', async () => {
    let bugReadCount = 0;
    const client = {
      request: async (method: string, path: string) => {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        if (method.toLowerCase() !== 'get') {
          return { status: 'success', responseBody: '<script>reload</script>' };
        }
        bugReadCount += 1;
        return bugReadCount === 1
          ? { actions: [] }
          : { actions: [{ id: 101, action: 'commented', actor: '其他用户', comment: '相同备注' }] };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=相同备注'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toMatchObject({ code: '2011' });
  });

  it('does not accept the account as actor when ZenTao displays a realname', async () => {
    let bugReadCount = 0;
    const client = {
      request: async (method: string, path: string) => {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        if (method.toLowerCase() !== 'get') {
          return { status: 'success', responseBody: '<script>reload</script>' };
        }
        bugReadCount += 1;
        return bugReadCount === 1
          ? { actions: [] }
          : { actions: [{ id: 101, action: 'commented', actor: 'tester', comment: '相同备注' }] };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=相同备注'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toMatchObject({ code: '2011' });
  });

  it('rejects multiple matching actions because the write cannot be identified uniquely', async () => {
    let bugReadCount = 0;
    const client = {
      request: async (method: string, path: string) => {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        if (method.toLowerCase() !== 'get') {
          return { status: 'success', responseBody: '<script>reload</script>' };
        }
        bugReadCount += 1;
        return bugReadCount === 1
          ? { actions: [] }
          : { actions: [
            { id: 101, action: 'commented', actor: '测试用户', comment: '重复备注' },
            { id: 102, action: 'commented', actor: '测试用户', comment: '重复备注' },
          ] };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=重复备注'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toMatchObject({ code: '2011' });
  });

  it('recovers an ambiguous POST result only when operation history verifies it', async () => {
    let bugReadCount = 0;
    const client = {
      request: async (method: string, path: string) => {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        if (method.toLowerCase() === 'post') {
          throw new ZentaoError('E5003', { url: 'https://zentao.example.com/action-comment-bug-42.html' });
        }
        bugReadCount += 1;
        return bugReadCount === 1
          ? { actions: [] }
          : { actions: [{ id: 101, action: 'commented', actor: '测试用户', comment: '结果未知备注' }] };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const execution = await executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=结果未知备注'],
      {},
      DEFAULT_CONFIG,
    );

    expect(execution.rawResponse).toEqual({
      status: 'success',
      verifiedAfterUncertainResponse: true,
      verifiedActionID: 101,
    });
  });

  it('keeps the ambiguous POST error after an unsuccessful history readback', async () => {
    let bugReadCount = 0;
    const client = {
      request: async (method: string, path: string) => {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        if (method.toLowerCase() === 'post') {
          throw new ZentaoError('E5003', { url: 'https://zentao.example.com/action-comment-bug-42.html' });
        }
        bugReadCount += 1;
        return { actions: [] };
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=无法确认备注'],
      {},
      DEFAULT_CONFIG,
    )).rejects.toMatchObject({ code: '5003' });
    expect(bugReadCount).toBe(2);
  });

  it('does not call the client for an invalid comment', async () => {
    let requestCount = 0;
    const client = {
      request: async () => {
        requestCount += 1;
        return {};
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await expect(executeModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=   '],
      {},
      DEFAULT_CONFIG,
    )).rejects.toThrow('选项 comment 的值无效');
    expect(requestCount).toBe(0);
  });
});
