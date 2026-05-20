import { describe, it, expect } from 'bun:test';
import { resolveModuleCommand } from '../src/modules/resolver.js';
import type { ModuleDefinition } from '../src/types/index.js';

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
});
