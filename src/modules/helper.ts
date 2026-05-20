import type { ModuleDefinition } from '../types/index.js';
import { MODULES } from './registry.js';

const moduleMap = new Map<string, ModuleDefinition>(
  MODULES.map(m => [m.name.toLowerCase(), m]),
);

export function getModule(name: string): ModuleDefinition | undefined {
  return moduleMap.get(name.toLowerCase());
}

export function getModuleNames(): string[] {
  return MODULES.map(m => m.name);
}

export function isModuleName(name: string): boolean {
  return moduleMap.has(name.toLowerCase());
}
