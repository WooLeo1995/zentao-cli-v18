import type { Profile } from '../types/index.js';
import { ZentaoClient } from '../api/client.js';
import { ZentaoError } from '../errors.js';
import { getCurrentProfile, getProfile, saveProfile, getProfileConfig, buildProfile } from '../config/store.js';
import { login, getEnvCredentials } from './login.js';

export interface AuthContext {
  client: ZentaoClient;
  profile: Profile;
}

export async function ensureAuth(options?: { insecure?: boolean; timeout?: number }): Promise<AuthContext> {
  const currentProfile = getCurrentProfile();
  if (currentProfile?.token) {
    const config = getProfileConfig(currentProfile);
    const clientOpts = {
      insecure: options?.insecure ?? config.insecure,
      timeout: options?.timeout ?? config.timeout,
    };
    currentProfile.lastUsedTime = new Date().toISOString();
    saveProfile(currentProfile);
    return {
      client: new ZentaoClient(currentProfile.server, currentProfile.token, clientOpts),
      profile: currentProfile,
    };
  }

  const env = getEnvCredentials();
  if (env.url && env.account) {
    if (env.token) {
      const clientOpts = { insecure: options?.insecure, timeout: options?.timeout };
      const normalizedServer = env.url.replace(/\/+$/, '');
      const existingProfile = getProfile(env.account, normalizedServer);
      const profile = buildProfile(env.url, env.account, env.token, undefined, undefined, existingProfile);
      saveProfile(profile);
      return { client: new ZentaoClient(env.url, env.token, clientOpts), profile };
    }
    if (env.password) {
      const clientOpts = { insecure: options?.insecure, timeout: options?.timeout };
      const result = await login(env.url, env.account, env.password, clientOpts);
      const profile = buildProfile(env.url, env.account, result.token, undefined, result.user);
      saveProfile(profile);
      return { client: new ZentaoClient(env.url, result.token, clientOpts), profile };
    }
  }

  throw new ZentaoError('E1006');
}
