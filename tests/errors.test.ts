import { describe, it, expect } from 'bun:test';
import { ZentaoError, formatError } from '../src/errors.js';

describe('ZentaoError', () => {
  it('replaces placeholders in message', () => {
    const err = new ZentaoError('E1002', { url: 'http://test.com' });
    expect(err.message).toContain('http://test.com');
    expect(err.code).toBe('1002');
  });

  it('formats as markdown', () => {
    const err = new ZentaoError('E1003');
    expect(formatError(err, 'markdown')).toMatch(/^Error\(E1003\)/);
  });

  it('formats as json', () => {
    const err = new ZentaoError('E1003');
    const parsed = JSON.parse(formatError(err, 'json'));
    expect(parsed.error.code).toBe('1003');
  });
});
