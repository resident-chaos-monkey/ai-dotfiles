import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import type { Manifest } from '../types.js';

export const MANIFEST_FILENAME = '.sync-agents.json';

const EMPTY_MANIFEST: Manifest = { version: 1, files: [], dirs: [] };

export function readManifest(baseDir: string): Manifest {
  const path = join(baseDir, MANIFEST_FILENAME);
  if (!existsSync(path)) return { ...EMPTY_MANIFEST };
  try {
    const raw = JSON.parse(readFileSync(path, 'utf-8')) as unknown;
    if (
      raw !== null &&
      typeof raw === 'object' &&
      Array.isArray((raw as Record<string, unknown>).files) &&
      Array.isArray((raw as Record<string, unknown>).dirs)
    ) {
      return raw as Manifest;
    }
  } catch {
    // malformed — degrade to first-run (no prune)
  }
  return { ...EMPTY_MANIFEST };
}

/** An empty manifest is not written, and an old one is removed, so an unused scope leaves no files. */
export function writeManifest(baseDir: string, manifest: Manifest, dryRun: boolean): void {
  if (dryRun) return;
  const path = join(baseDir, MANIFEST_FILENAME);
  if (manifest.files.length === 0 && manifest.dirs.length === 0) {
    rmSync(path, { force: true });
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
}
