import { describe, it, expect } from 'bun:test';
import { ZentaoClient } from '../src/api/client.js';

describe('ZentaoClient', () => {
  it('constructs baseUrl correctly with trailing slash', () => {
    const client = new ZentaoClient('https://zentao.example.com/', 'mytoken');
    expect(client.baseUrl).toBe('https://zentao.example.com/api.php/v1');
  });

  it('constructs baseUrl correctly without trailing slash', () => {
    const client = new ZentaoClient('https://zentao.example.com', 'mytoken');
    expect(client.baseUrl).toBe('https://zentao.example.com/api.php/v1');
  });
});
