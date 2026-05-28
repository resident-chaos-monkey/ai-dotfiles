import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from 'fs';
import { join, basename, dirname } from 'path';
import { parseFrontmatter, emitFrontmatter, wrapWithHeader } from '../core/frontmatter.js';
import type { SyncVerb } from '../types.js';

interface WriteOptions {
  dryRun?: boolean;
}

function writeFile(
  targetPath: string,
  output: string,
  dryRun: boolean,
): SyncVerb {
  const existed = existsSync(targetPath);
  const existing = existed ? readFileSync(targetPath, 'utf-8') : null;
  if (existing === output) return 'unchanged';
  if (!dryRun) {
    mkdirSync(dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, output, 'utf-8');
  }
  return existed ? 'updated' : 'created';
}

/** Recursively list all file paths relative to a directory. */
function listFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const sub of listFiles(full)) {
        results.push(join(entry.name, sub));
      }
    } else {
      results.push(entry.name);
    }
  }
  return results.sort();
}

function skillIsUpToDate(sourceDir: string, targetDir: string): boolean {
  if (!existsSync(targetDir)) return false;
  const srcFiles = listFiles(sourceDir);
  const tgtFiles = listFiles(targetDir);
  if (srcFiles.length !== tgtFiles.length) return false;
  for (let i = 0; i < srcFiles.length; i++) {
    if (srcFiles[i] !== tgtFiles[i]) return false;
    const srcContent = readFileSync(join(sourceDir, srcFiles[i]), 'utf-8');
    const tgtContent = readFileSync(join(targetDir, tgtFiles[i]), 'utf-8');
    if (srcContent !== tgtContent) return false;
  }
  return true;
}

function copyDir(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const src = join(sourceDir, entry.name);
    const tgt = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyDir(src, tgt);
    } else {
      writeFileSync(tgt, readFileSync(src));
    }
  }
}

export function transformFrontmatterForRule(
  frontmatter: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof frontmatter.description === 'string') {
    out.description = frontmatter.description;
  }
  if (typeof frontmatter.globs === 'string' && frontmatter.globs) {
    out.globs = frontmatter.globs;
    out.alwaysApply = false;
  } else {
    out.alwaysApply =
      typeof frontmatter.alwaysApply === 'boolean'
        ? frontmatter.alwaysApply
        : true;
  }
  return out;
}

export function writeRule(
  sourcePath: string,
  targetDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const content = readFileSync(sourcePath, 'utf-8');
  const { frontmatter, body } = parseFrontmatter(content);
  const id = basename(sourcePath, '.md');
  const targetPath = join(targetDir, `${id}.mdc`);

  const transformedFm = transformFrontmatterForRule(frontmatter);
  const emitted = emitFrontmatter(transformedFm, body);
  const output = wrapWithHeader(emitted);

  return { id, verb: writeFile(targetPath, output, opts.dryRun ?? false) };
}

export function writeCommand(
  sourcePath: string,
  targetDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const content = readFileSync(sourcePath, 'utf-8');
  const { body } = parseFrontmatter(content);
  const id = basename(sourcePath, '.md');
  const targetPath = join(targetDir, `${id}.md`);

  const output = wrapWithHeader(body);
  return { id, verb: writeFile(targetPath, output, opts.dryRun ?? false) };
}

export function writeSkill(
  sourceDir: string,
  targetBaseDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const skillName = basename(sourceDir);
  const targetDir = join(targetBaseDir, skillName);
  const existed = existsSync(targetDir);
  const upToDate = existed && skillIsUpToDate(sourceDir, targetDir);
  if (!upToDate && !opts.dryRun) {
    if (existed) rmSync(targetDir, { recursive: true, force: true });
    copyDir(sourceDir, targetDir);
  }
  const verb: SyncVerb = upToDate ? 'unchanged' : existed ? 'updated' : 'created';
  return { id: skillName, verb };
}


