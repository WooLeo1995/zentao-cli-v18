import { describe, it, expect } from 'bun:test';
import { MODULES } from '../src/modules/registry.js';

describe('registry', () => {
  it('has 18 modules', () => {
    expect(MODULES.length).toBe(18);
  });

  it('every module has at least a list or get action', () => {
    for (const mod of MODULES) {
      const hasListOrGet = mod.actions.some(a => a.type === 'list' || a.type === 'get');
      expect(hasListOrGet).toBe(true);
    }
  });

  it('every list action has pagerGetter', () => {
    for (const mod of MODULES) {
      for (const action of mod.actions) {
        if (action.type === 'list') {
          expect(action.pagerGetter).toBeDefined();
        }
      }
    }
  });

  it('every list action has resultGetter', () => {
    for (const mod of MODULES) {
      for (const action of mod.actions) {
        if (action.type === 'list') {
          expect(action.resultGetter).toBeDefined();
        }
      }
    }
  });

  it('registers the Bug comment action for the web form endpoint', () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    const comment = bug?.actions.find((action) => action.name === 'comment');

    expect(comment).toMatchObject({
      name: 'comment',
      type: 'action',
      method: 'post',
      path: '/action-comment-bug-{bugID}.html',
      endpointBase: 'server',
      bodyEncoding: 'form',
      responseType: 'web-action',
      pathParams: { bugID: 'Bug ID' },
      requestBody: {
        schema: {
          required: ['comment'],
          additionalProperties: false,
          properties: {
            comment: { type: 'string', minLength: 1, not: { enum: ['0'] } },
          },
        },
      },
      render: 'action',
    });
  });
});
