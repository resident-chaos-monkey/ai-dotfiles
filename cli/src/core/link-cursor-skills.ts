import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync } from 'fs';
import { join, relative, resolve, sep } from 'path';
import type { SyncResult } from '../types.js';

/** Skill folder names Cursor should see. One `owner/repo@skill` per line. */
const SKILL_LINE = /^[^#\s][^@]*@([A-Za-z0-9][A-Za-z0-9._-]*)$/;

export interface LinkCursorSkillsInput {
  listText: string;
  agentsSkillsDir: string;
  cursorSkillsDir: string;
  dryRun: boolean;
}

export interface LinkCursorSkillsResult {
  created: string[];
  updated: string[];
  unchanged: string[];
  removed: string[];
  errors: string[];
}

export function skillNamesFromList(text: string): { names: string[]; errors: string[] } {
  const names: string[] = [];
  const errors: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = SKILL_LINE.exec(line);
    if (!match) {
      errors.push(`npx-skills.txt: expected owner/repo@skill, got "${line}"`);
      continue;
    }
    names.push(match[1]);
  }
  return { names, errors };
}

function linkTarget(linkPath: string): string | null {
  try {
    return resolve(join(linkPath, '..'), readlinkSync(linkPath));
  } catch {
    return null;
  }
}

function isInside(path: string, root: string): boolean {
  const base = resolve(root);
  const target = resolve(path);
  return target === base || target.startsWith(base + sep);
}

function pointsAt(linkPath: string, sourceDir: string): boolean {
  const target = linkTarget(linkPath);
  return target !== null && resolve(target) === resolve(sourceDir);
}

/** Symlink each listed skill from the agents store into ~/.cursor/skills. */
export function linkCursorMarketplaceSkills(input: LinkCursorSkillsInput): LinkCursorSkillsResult {
  const result: LinkCursorSkillsResult = {
    created: [],
    updated: [],
    unchanged: [],
    removed: [],
    errors: [],
  };
  const parsed = skillNamesFromList(input.listText);
  result.errors.push(...parsed.errors);
  const desired = new Set(parsed.names);
  const agentsRoot = resolve(input.agentsSkillsDir);

  for (const name of desired) {
    const sourceDir = join(input.agentsSkillsDir, name);
    if (!existsSync(sourceDir)) continue;
    const destPath = join(input.cursorSkillsDir, name);
    let kind: 'missing' | 'symlink' | 'other' = 'missing';
    try {
      kind = lstatSync(destPath).isSymbolicLink() ? 'symlink' : 'other';
    } catch {
      kind = 'missing';
    }

    if (kind === 'symlink' && pointsAt(destPath, sourceDir)) {
      result.unchanged.push(name);
      continue;
    }
    if (kind === 'other') {
      result.errors.push(`${destPath} exists and is not a symlink`);
      continue;
    }
    if (kind === 'symlink') {
      const target = linkTarget(destPath);
      if (target === null || !isInside(target, agentsRoot)) {
        result.errors.push(`${destPath} is a symlink to something other than ${agentsRoot}`);
        continue;
      }
    }

    if (!input.dryRun) {
      mkdirSync(input.cursorSkillsDir, { recursive: true });
      if (kind === 'symlink') rmSync(destPath);
      symlinkSync(relative(input.cursorSkillsDir, sourceDir), destPath);
    }
    if (kind === 'missing') result.created.push(name);
    else result.updated.push(name);
  }

  if (!existsSync(input.cursorSkillsDir)) return result;
  for (const entry of readdirSync(input.cursorSkillsDir, { withFileTypes: true })) {
    if (!entry.isSymbolicLink() || desired.has(entry.name)) continue;
    const linkPath = join(input.cursorSkillsDir, entry.name);
    const target = linkTarget(linkPath);
    if (target === null || !isInside(target, agentsRoot)) continue;
    if (!input.dryRun) rmSync(linkPath);
    result.removed.push(entry.name);
  }
  return result;
}

export function readCursorSkillLinks(
  configRoot: string,
  userHome: string,
  dryRun: boolean,
): LinkCursorSkillsResult | null {
  const listPath = join(configRoot, 'npx-skills.txt');
  if (!existsSync(listPath)) return null;
  return linkCursorMarketplaceSkills({
    listText: readFileSync(listPath, 'utf-8'),
    agentsSkillsDir: join(userHome, '.agents', 'skills'),
    cursorSkillsDir: join(userHome, '.cursor', 'skills'),
    dryRun,
  });
}

export function asSyncPaths(linked: LinkCursorSkillsResult): SyncResult {
  const pathFor = (name: string) => `~/.cursor/skills/${name}`;
  return {
    created: linked.created.map(pathFor),
    updated: linked.updated.map(pathFor),
    unchanged: linked.unchanged.map(pathFor),
    removed: linked.removed.map(pathFor),
    errors: linked.errors,
  };
}
