import type { Profile } from '../types/index.js';
import { ZentaoClient } from '../api/client.js';
import { ZentaoError } from '../errors.js';
import { getCurrentProfile, getProfile, saveProfile, getProfileConfig, buildProfile } from '../config/store.js';
import { login, getEnvCredentials } from './login.js';

export interface AuthContext {
  client: ZentaoClient;
  profile: Profile;
}

type AuthOptions = { insecure?: boolean; timeout?: number };

function createAuthenticatedClient(profile: Profile, options?: AuthOptions): ZentaoClient {
  const env = getEnvCredentials();
  const envServer = env.url?.replace(/\/+$/, '');
  const canRefresh = Boolean(
    env.password
    && env.account === profile.account
    && envServer === profile.server,
  );

  return new ZentaoClient(profile.server, profile.token, {
    ...options,
    refreshToken: canRefresh
      ? async () => {
          const result = await login(profile.server, profile.account, env.password!, options);
          const refreshed = buildProfile(
            profile.server,
            profile.account,
            result.token,
            profile.serverConfig,
            result.user,
            profile,
          );
          Object.assign(profile, refreshed);
          saveProfile(profile, { setCurrent: false });
          return result.token;
        }
      : undefined,
  });
}

export async function ensureAuth(options?: AuthOptions): Promise<AuthContext> {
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
      client: createAuthenticatedClient(currentProfile, clientOpts),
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
      return { client: createAuthenticatedClient(profile, clientOpts), profile };
    }
    if (env.password) {
      const clientOpts = { insecure: options?.insecure, timeout: options?.timeout };
      const result = await login(env.url, env.account, env.password, clientOpts);
      const profile = buildProfile(env.url, env.account, result.token, undefined, result.user);
      saveProfile(profile);
      return { client: createAuthenticatedClient(profile, clientOpts), profile };
    }
  }

  throw new ZentaoError('E1006');
}
