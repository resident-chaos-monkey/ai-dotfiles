import { createHash } from 'crypto';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join, relative, sep } from 'path';
import type { SkillFile } from './skill-audit.js';

/** The skills tool's record of what it installed: skill name to commit. */
export function readInstalledCommits(userDir: string): Map<string, string | undefined> {
  const path = join(userDir, '.agents', '.skill-lock.json');
  if (!existsSync(path)) return new Map();
  const lock: unknown = JSON.parse(readFileSync(path, 'utf-8'));
  const skills = lock && typeof lock === 'object' && 'skills' in lock ? lock.skills : undefined;
  if (!skills || typeof skills !== 'object') throw new Error(`${path}: no "skills" object`);
  return new Map(
    Object.entries(skills).map(([name, entry]: [string, unknown]) => {
      const commit = entry && typeof entry === 'object' && 'commit' in entry ? entry.commit : undefined;
      return [name, typeof commit === 'string' ? commit : undefined];
    }),
  );
}

export const skillFolder = (userDir: string, skill: string): string => join(userDir, '.agents', 'skills', skill);

function blobSha(content: Buffer): string {
  return createHash('sha1').update(`blob ${content.length}\0`).update(content).digest('hex');
}

/** Installed files that the audited version does not have, or has with different content. */
export function unexpectedFiles(folder: string, audited: SkillFile[]): string[] {
  const expected = new Map(audited.map((file) => [file.path, file.sha]));
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .flatMap((entry) => {
      const fullPath = join(entry.parentPath, entry.name);
      const path = relative(folder, fullPath).split(sep).join('/');
      const matches = entry.isFile() && expected.get(path) === blobSha(readFileSync(fullPath));
      return matches ? [] : [path];
    })
    .sort();
}
