import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

declare const BUILD_VERSION: string | undefined;

export function getCliVersion(): string {
  if (typeof BUILD_VERSION !== 'undefined') return BUILD_VERSION;
  const thisFile = fileURLToPath(import.meta.url);
  const thisDir = dirname(thisFile);
  const candidates = [
    join(thisDir, '..', 'package.json'),
    join(thisDir, '..', '..', 'package.json'),
    join(thisDir, '..', '..', '..', 'package.json'),
  ];
  for (const candidate of candidates) {
    try {
      if (!existsSync(candidate)) continue;
      const pkg = JSON.parse(readFileSync(candidate, 'utf-8'));
      if (typeof pkg.version === 'string' && typeof pkg.name === 'string' && pkg.bin) return pkg.version;
    } catch { /* continue */ }
  }
  return 'unknown';
}
