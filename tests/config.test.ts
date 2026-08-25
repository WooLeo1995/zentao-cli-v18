import { describe, it, expect, beforeEach } from 'bun:test';
import { join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import {
  __resetConfigStoreForTests,
  setConfigPath,
  saveProfile,
  getCurrentProfile,
  getAllProfiles,
  removeProfile,
  profileKey,
  buildProfile,
} from '../src/config/store.js';

let tmpDir: string;

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), 'zentao-v18-test-'));
  __resetConfigStoreForTests();
  setConfigPath(join(tmpDir, 'zentao.json'));
});

describe('config store', () => {
  it('saves and retrieves a profile', () => {
    const profile = buildProfile('https://zentao.example.com', 'admin', 'token123');
    saveProfile(profile);
    const current = getCurrentProfile();
    expect(current?.account).toBe('admin');
    expect(current?.token).toBe('token123');
  });

  it('profileKey format is account@server', () => {
    expect(profileKey('admin', 'https://zentao.example.com')).toBe('admin@https://zentao.example.com');
  });

  it('removes a profile', () => {
    const profile = buildProfile('https://zentao.example.com', 'admin', 'token123');
    saveProfile(profile);
    const key = profileKey('admin', 'https://zentao.example.com');
    expect(removeProfile(key)).toBe(true);
    expect(getAllProfiles()).toHaveLength(0);
  });

  it('updates a profile token without switching the current profile', () => {
    const first = buildProfile('https://zentao.example.com', 'first', 'old-token');
    const second = buildProfile('https://zentao.example.com', 'second', 'second-token');
    saveProfile(first);
    saveProfile(second);

    first.token = 'fresh-token';
    saveProfile(first, { setCurrent: false });

    expect(getCurrentProfile()?.account).toBe('second');
    expect(getAllProfiles().find((profile) => profile.account === 'first')?.token).toBe('fresh-token');
  });
});
