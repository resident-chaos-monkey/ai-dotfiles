import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
} from 'fs';
import { join, basename, dirname } from 'path';
import {
  parseFrontmatter,
  emitFrontmatter,
  wrapWithHeader,
  globList,
  withToolOverrides,
} from '../core/frontmatter.js';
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

function listFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const sub of listFiles(full)) results.push(join(entry.name, sub));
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
    if (
      readFileSync(join(sourceDir, srcFiles[i]), 'utf-8') !==
      readFileSync(join(targetDir, tgtFiles[i]), 'utf-8')
    )
      return false;
  }
  return true;
}

function copyDir(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const src = join(sourceDir, entry.name);
    const tgt = join(targetDir, entry.name);
    if (entry.isDirectory()) copyDir(src, tgt);
    else writeFileSync(tgt, readFileSync(src));
  }
}

export function transformFrontmatterForCommand(
  frontmatter: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof frontmatter.description === 'string') {
    out.description = frontmatter.description;
  }
  return out;
}

export function writeRulesDoc(
  rulePaths: string[],
  targetPath: string,
  opts: WriteOptions = {},
): SyncVerb {
  if (rulePaths.length === 0) return 'unchanged';
  const sections = rulePaths.map((p) => {
    const { body } = parseFrontmatter(readFileSync(p, 'utf-8'));
    return body.trim();
  });
  const output = wrapWithHeader(sections.join('\n\n---\n\n') + '\n');
  return writeFile(targetPath, output, opts.dryRun ?? false);
}

export function writeCommand(
  sourcePath: string,
  targetDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const content = readFileSync(sourcePath, 'utf-8');
  const { frontmatter, body } = parseFrontmatter(content);
  const id = basename(sourcePath, '.md');
  const targetPath = join(targetDir, `${id}.md`);

  const transformedFm = transformFrontmatterForCommand(frontmatter);
  const hasDescription = Object.keys(transformedFm).length > 0;
  const output = wrapWithHeader(
    hasDescription ? emitFrontmatter(transformedFm, body) : body,
  );

  return { id, verb: writeFile(targetPath, output, opts.dryRun ?? false) };
}

/** Claude Code loads `.md` files in `rules/` by itself. `paths` limits a rule to matching files. */
export function transformFrontmatterForRule(
  source: Record<string, unknown>,
): Record<string, unknown> {
  const frontmatter = withToolOverrides(source, 'claude');
  const paths = globList(frontmatter.paths ?? frontmatter.globs);
  return paths.length > 0 ? { paths } : {};
}

export function writeRule(
  sourcePath: string,
  targetDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const { frontmatter, body } = parseFrontmatter(readFileSync(sourcePath, 'utf-8'));
  const id = basename(sourcePath, '.md');
  const targetPath = join(targetDir, `${id}.md`);

  const transformedFm = transformFrontmatterForRule(frontmatter);
  const hasPaths = Object.keys(transformedFm).length > 0;
  const output = wrapWithHeader(hasPaths ? emitFrontmatter(transformedFm, body) : body);

  return { id, verb: writeFile(targetPath, output, opts.dryRun ?? false) };
}

/** Older syncs imported `rules/*.mdc` from this block in ~/.claude/CLAUDE.md. */
export const MANAGED_BEGIN = '<!-- sync-agents:begin -->';
const MANAGED_END = '<!-- sync-agents:end -->';

/** Removes the old import block. Content outside the block is kept. */
export function removeManagedSection(
  claudeMdPath: string,
  opts: WriteOptions = {},
): SyncVerb {
  if (!existsSync(claudeMdPath)) return 'unchanged';
  const existing = readFileSync(claudeMdPath, 'utf-8');
  const beginIdx = existing.indexOf(MANAGED_BEGIN);
  const endIdx = existing.indexOf(MANAGED_END);
  if (beginIdx === -1 || endIdx < beginIdx) return 'unchanged';

  const before = existing.slice(0, beginIdx);
  const after = existing.slice(endIdx + MANAGED_END.length);
  const rest = (before + after).replace(/\n{3,}/g, '\n\n').trim();
  if (!opts.dryRun) writeFileSync(claudeMdPath, rest ? rest + '\n' : '', 'utf-8');
  return 'updated';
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
