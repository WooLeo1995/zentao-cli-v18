import type { Profile, Workspace, WorkspaceRef } from '../types/index.js';
import { saveProfile } from './store.js';

export function ensureCurrentWorkspace(profile: Profile): Workspace {
  if (!profile.workspaces) profile.workspaces = [];
  const byId = profile.currentWorkspace
    ? profile.workspaces.find(w => w.id === profile.currentWorkspace)
    : undefined;
  if (byId) return byId;
  if (profile.workspaces.length > 0) {
    profile.currentWorkspace = profile.workspaces[0].id;
    saveProfile(profile);
    return profile.workspaces[0];
  }
  return createWorkspace(profile, {});
}

export function getCurrentWorkspace(profile: Profile): Workspace {
  return ensureCurrentWorkspace(profile);
}

export function listWorkspaces(profile: Profile): Workspace[] {
  ensureCurrentWorkspace(profile);
  return profile.workspaces ?? [];
}

export function getWorkspaceById(profile: Profile, id: number): Workspace | undefined {
  return profile.workspaces?.find(w => w.id === id);
}

export function setCurrentWorkspace(profile: Profile, id: number): boolean {
  const ws = getWorkspaceById(profile, id);
  if (!ws) return false;
  profile.currentWorkspace = id;
  saveProfile(profile);
  return true;
}

function nextWorkspaceId(profile: Profile): number {
  const workspaces = profile.workspaces ?? [];
  if (workspaces.length === 0) return 1;
  return Math.max(...workspaces.map(w => w.id)) + 1;
}

function createWorkspace(
  profile: Profile,
  params: { product?: WorkspaceRef; project?: WorkspaceRef; execution?: WorkspaceRef },
): Workspace {
  if (!profile.workspaces) profile.workspaces = [];
  const ws: Workspace = { id: nextWorkspaceId(profile), ...params };
  profile.workspaces.push(ws);
  profile.currentWorkspace = ws.id;
  saveProfile(profile);
  return ws;
}
