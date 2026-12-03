import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { basename, dirname, join } from 'path';
import { parseFrontmatter, wrapWithHeader, AUTO_GEN_HEADER } from '../core/frontmatter.js';
import type { SyncVerb } from '../types.js';

/**
 * Grok Build CLI (the terminal UI, `grok`) reads rules from AGENTS.md files and
 * every `*.md` in a project's `.grok/rules/`, plus global rules in `~/.grok/`.
 * It does not read the desktop app's `.mdc` rules, so rules are written for it
 * separately. It ignores rule frontmatter: every rule loads in every session.
 * Skills and MCP need nothing here: the CLI reads `.agents/skills/` and
 * `.cursor/mcp.json`, which sync writes for both surfaces.
 */

interface WriteOptions {
  dryRun?: boolean;
}

export const GROK_BEGIN = '<!-- sync-agents:begin -->';
export const GROK_END = '<!-- sync-agents:end -->';

function splitManaged(existing: string): { before: string; after: string } | null {
  const beginIdx = existing.indexOf(GROK_BEGIN);
  const endIdx = existing.indexOf(GROK_END);
  if (beginIdx === -1 || endIdx < beginIdx) return null;
  return {
    before: existing.slice(0, beginIdx),
    after: existing.slice(endIdx + GROK_END.length),
  };
}

function joinParts(...parts: string[]): string {
  const text = parts.map((p) => p.trim()).filter(Boolean).join('\n\n');
  return text ? text + '\n' : '';
}

/**
 * Writes the rule bodies into a managed block in `targetPath`. Text outside
 * the block is the user's own and is kept. With no rules, the block is
 * removed, and the file too if nothing else is left in it.
 */
export function writeRulesBlock(
  rulePaths: string[],
  targetPath: string,
  opts: WriteOptions = {},
): SyncVerb {
  const existed = existsSync(targetPath);
  const existing = existed ? readFileSync(targetPath, 'utf-8') : '';
  const parts = splitManaged(existing);
  const before = parts ? parts.before : existing;
  const after = parts ? parts.after : '';

  let output: string;
  if (rulePaths.length === 0) {
    if (!parts) return 'unchanged';
    output = joinParts(before, after);
  } else {
    const bodies = rulePaths.map((p) => parseFrontmatter(readFileSync(p, 'utf-8')).body.trim());
    const block = [GROK_BEGIN, AUTO_GEN_HEADER, bodies.join('\n\n---\n\n'), GROK_END].join('\n\n');
    output = joinParts(before, block, after);
  }

  if (output === existing) return 'unchanged';
  if (!opts.dryRun) {
    if (output === '') {
      rmSync(targetPath, { force: true });
    } else {
      mkdirSync(dirname(targetPath), { recursive: true });
      writeFileSync(targetPath, output, 'utf-8');
    }
  }
  return existed ? 'updated' : 'created';
}

// ── Workspace rules: .grok/rules/<id>.md ─────────────────────────────────────

/** Grok Build CLI reads every `*.md` in a project's `.grok/rules/` and ignores frontmatter, so it is dropped. */
export function writeRule(
  sourcePath: string,
  rulesDir: string,
  opts: WriteOptions = {},
): { id: string; verb: SyncVerb } {
  const id = basename(sourcePath, '.md');
  const { body } = parseFrontmatter(readFileSync(sourcePath, 'utf-8'));
  const output = wrapWithHeader(body.trim() + '\n');
  const targetPath = join(rulesDir, `${id}.md`);
  const existed = existsSync(targetPath);
  if (existed && readFileSync(targetPath, 'utf-8') === output) return { id, verb: 'unchanged' };
  if (!opts.dryRun) {
    mkdirSync(rulesDir, { recursive: true });
    writeFileSync(targetPath, output, 'utf-8');
  }
  return { id, verb: existed ? 'updated' : 'created' };
}
