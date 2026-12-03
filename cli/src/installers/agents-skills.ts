import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { basename, dirname, join } from 'path';
import { parseFrontmatter, emitFrontmatter, wrapWithHeader } from '../core/frontmatter.js';
import type { SyncVerb } from '../types.js';

/**
 * `.agents/skills/` (project) and `~/.agents/skills/` (user) are the folders both
 * Grok Build surfaces read: the desktop app and the CLI. One copy serves both.
 * Grok Build has no file-based commands for the CLI, but a skill with
 * `disable-model-invocation: true` runs only as `/<name>` in both surfaces,
 * which is what a command is.
 */

interface WriteOptions {
  dryRun?: boolean;
}

/** Skill names must be lowercase letters, numbers and hyphens, and match the folder name. */
export const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Problems that stop a command from becoming a valid skill. Empty when it can. */
export function commandSkillProblems(id: string, frontmatter: Record<string, unknown>): string[] {
  const problems: string[] = [];
  if (typeof frontmatter.description !== 'string' || frontmatter.description.trim() === '') {
    problems.push('needs a description to become a skill');
  }
  if (!SKILL_NAME.test(id)) {
    problems.push('file name must be lowercase letters, numbers and hyphens to become a skill name');
  }
  return problems;
}

/** Writes `agent/commands/<id>.md` as `<skillsDir>/<id>/SKILL.md`. Throws when it cannot. */
export function writeCommandAsSkill(
  sourcePath: string,
  skillsDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const id = basename(sourcePath, '.md');
  const { frontmatter, body } = parseFrontmatter(readFileSync(sourcePath, 'utf-8'));
  const problems = commandSkillProblems(id, frontmatter);
  if (problems.length > 0) {
    throw new Error(`agent/commands/${id}.md: ${problems.join('; ')}`);
  }
  const output = wrapWithHeader(
    emitFrontmatter(
      { name: id, description: frontmatter.description, 'disable-model-invocation': true },
      body,
    ),
  );
  const targetPath = join(skillsDir, id, 'SKILL.md');
  const existed = existsSync(targetPath);
  if (existed && readFileSync(targetPath, 'utf-8') === output) return { id, verb: 'unchanged' };
  if (!opts.dryRun) {
    mkdirSync(dirname(targetPath), { recursive: true });
    writeFileSync(targetPath, output, 'utf-8');
  }
  return { id, verb: existed ? 'updated' : 'created' };
}
