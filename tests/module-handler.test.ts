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

const rawResponse = {
  status: 'success',
  responseBody: "<html><script>if(parent !== window) parent.location.reload(true);</script>",
};
const verifiedResponse = { ...rawResponse, verifiedActionID: 987 };

function createClient(): ZentaoClient {
  let readCount = 0;
  return {
    request: async (method: string, path: string) => {
      if (method.toLowerCase() === 'get') {
        if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
        readCount += 1;
        return readCount === 1
          ? { actions: [] }
          : { actions: [{ id: 987, action: 'commented', actor: '测试用户', comment: '渲染测试' }] };
      }
      return rawResponse;
    },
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

  it('preserves the complete web action response in raw output', async () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const client = (() => {
      let readCount = 0;
      return {
        request: async (method: string, path: string) => {
          if (method.toLowerCase() === 'get') {
            if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
            readCount += 1;
            return readCount === 1
              ? { actions: [] }
              : { actions: [{ id: 987, action: 'commented', actor: '测试用户', comment: '原始响应测试' }] };
          }
          return rawResponse;
        },
      } as unknown as ZentaoClient;
    })();
    const output = await captureOutput(() => handleModuleCommand(
      client,
      bug!,
      'comment',
      ['42', '--comment=原始响应测试'],
      profile,
      { format: 'raw' },
    ));

    expect(JSON.parse(output)).toEqual(verifiedResponse);
  });

  it('deduplicates repeated Bug IDs before posting comments', async () => {
    let postCount = 0;
    const reads = new Map<string, number>();
    const client = {
      request: async (method: string, path: string) => {
        if (method.toLowerCase() === 'get') {
          if (path === '/user') return { profile: { account: 'tester', realname: '测试用户' } };
          const count = (reads.get(path) ?? 0) + 1;
          reads.set(path, count);
          return count === 1
            ? { actions: [] }
            : { actions: [{ id: 987, action: 'commented', actor: '测试用户', comment: '只应提交一次' }] };
        }
        postCount += 1;
        return rawResponse;
      },
    } as unknown as ZentaoClient;
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    await handleModuleCommand(
      client,
      bug!,
      'comment',
      ['42,042,42', '--comment=只应提交一次'],
      profile,
      { silent: true },
    );

    expect(postCount).toBe(1);
  });
});
