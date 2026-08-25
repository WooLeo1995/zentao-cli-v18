import Configstore from 'configstore';
import { chmodSync, existsSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { homedir } from 'node:os';
import type { ConfigData, Profile, ServerConfig, UpdateCheckData, UserConfig } from '../types/index.js';
import { ZentaoError } from '../errors.js';
import { DEFAULT_CONFIG, CONFIG_DIR } from './defaults.js';

function defaultConfigPath(): string {
  return join(homedir(), '.config', CONFIG_DIR, 'zentao.json');
}

let configPath: string = defaultConfigPath();
let store: Configstore | null = null;

function getStore(): Configstore {
  if (!store) {
    store = new Configstore('zentao-cli-v18', {}, { configPath });
    enforcePermissions();
  }
  return store;
}

function enforcePermissions(): void {
  try {
    if (existsSync(configPath)) chmodSync(configPath, 0o600);
  } catch { /* ignore */ }
}

function expandHome(p: string): string {
  if (p === '~') return homedir();
  if (p.startsWith('~/') || p.startsWith('~\\')) return join(homedir(), p.slice(2));
  return p;
}

export function setConfigPath(p: string): void {
  if (typeof p !== 'string' || p.trim() === '') throw new Error('setConfigPath: path must be a non-empty string');
  const expanded = expandHome(p);
  const absolute = isAbsolute(expanded) ? expanded : resolve(expanded);
  if (store && absolute !== configPath) throw new Error('setConfigPath: cannot change config path after store has been initialized');
  configPath = absolute;
}

export function getDefaultConfigPath(): string { return defaultConfigPath(); }

export function __resetConfigStoreForTests(): void {
  store = null;
  configPath = defaultConfigPath();
}

export function getConfigData(): ConfigData {
  try {
    const s = getStore();
    return {
      currentProfile: s.get('currentProfile') as string | undefined,
      profiles: s.get('profiles') as Profile[] | undefined,
    };
  } catch {
    throw new ZentaoError('E1005', { path: configPath });
  }
}

export function profileKey(account: string, server: string): string {
  return `${account}@${server}`;
}

export function getCurrentProfile(): Profile | undefined {
  const data = getConfigData();
  if (!data.currentProfile || !data.profiles?.length) return undefined;
  return data.profiles.find(p => profileKey(p.account, p.server) === data.currentProfile);
}

export function getProfile(account: string, server: string): Profile | undefined {
  const data = getConfigData();
  return data.profiles?.find(p => p.account === account && p.server === server);
}

export function findProfileByKey(key: string): Profile | undefined {
  const data = getConfigData();
  return data.profiles?.find(p =>
    profileKey(p.account, p.server) === key ||
    p.account === key ||
    `${p.account}@${new URL(p.server).hostname}` === key,
  );
}

export function saveProfile(profile: Profile, options?: { setCurrent?: boolean }): void {
  const s = getStore();
  const profiles = (s.get('profiles') as Profile[] | undefined) ?? [];
  const idx = profiles.findIndex(p => p.account === profile.account && p.server === profile.server);
  if (idx >= 0) profiles[idx] = profile; else profiles.push(profile);
  s.set('profiles', profiles);
  if (options?.setCurrent !== false) {
    s.set('currentProfile', profileKey(profile.account, profile.server));
  }
  enforcePermissions();
}

export function removeProfile(key: string): boolean {
  const s = getStore();
  const profiles = (s.get('profiles') as Profile[] | undefined) ?? [];
  const idx = profiles.findIndex(p => profileKey(p.account, p.server) === key);
  if (idx < 0) return false;
  profiles.splice(idx, 1);
  s.set('profiles', profiles);
  const current = s.get('currentProfile') as string | undefined;
  if (current === key) s.set('currentProfile', profiles.length > 0 ? profileKey(profiles[0].account, profiles[0].server) : undefined);
  enforcePermissions();
  return true;
}

export function setCurrentProfile(key: string): boolean {
  const profile = findProfileByKey(key);
  if (!profile) return false;
  getStore().set('currentProfile', profileKey(profile.account, profile.server));
  return true;
}

export function getAllProfiles(): Profile[] {
  return getConfigData().profiles ?? [];
}

export function getProfileConfig(profile: Profile): Required<UserConfig> {
  return { ...DEFAULT_CONFIG, ...profile.config };
}

export function setProfileConfig(profile: Profile, key: string, value: unknown): void {
  if (!profile.config) profile.config = {};
  (profile.config as Record<string, unknown>)[key] = value;
  saveProfile(profile);
}

export function updateProfile(profile: Profile, updates: Partial<Profile>): void {
  Object.assign(profile, updates);
  saveProfile(profile);
}

export function getConfigPath(): string { return configPath; }

export function buildProfile(
  server: string,
  account: string,
  token: string,
  serverConfig?: ServerConfig,
  user?: Record<string, unknown>,
  oldProfile?: Profile,
): Profile {
  const now = new Date().toISOString();
  return {
    ...oldProfile,
    server: server.replace(/\/+$/, ''),
    account,
    token,
    user: oldProfile ? { ...oldProfile.user, ...user } : user,
    loginTime: now,
    lastUsedTime: now,
    serverConfig: oldProfile?.serverConfig ?? serverConfig,
  };
}

export function getUpdateCheckData(): UpdateCheckData | undefined {
  try { return getStore().get('updateCheck') as UpdateCheckData | undefined; } catch { return undefined; }
}

export function setUpdateCheckData(data: UpdateCheckData): void {
  getStore().set('updateCheck', data);
  enforcePermissions();
}
