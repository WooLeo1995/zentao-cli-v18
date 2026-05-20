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
});
