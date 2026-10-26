import { parse, stringify } from 'yaml';
import type { ParsedFile } from '../types.js';

export const AUTO_GEN_HEADER =
  '<!-- AUTO-GENERATED — do not edit by hand.\n' +
  '     Source of truth: agent/ directory. Run `make sync-agents` to regenerate. -->';

/** Frontmatter must stay on line 1 or Cursor and Claude ignore it, so the header goes after it. */
export function wrapWithHeader(content: string): string {
  const trimmed = content.trimStart();
  const frontmatter = trimmed.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/);
  if (!frontmatter) return `${AUTO_GEN_HEADER}\n\n${trimmed}`;
  const body = trimmed.slice(frontmatter[0].length).trimStart();
  return `${frontmatter[0]}\n${AUTO_GEN_HEADER}\n\n${body}`;
}

export function parseFrontmatter(content: string): ParsedFile {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: content };
  }
  const frontmatter = (parse(match[1]) as Record<string, unknown>) ?? {};
  const body = match[2].trimStart();
  return { frontmatter, body };
}

export function emitFrontmatter(
  frontmatter: Record<string, unknown>,
  body: string,
): string {
  const yamlStr = stringify(frontmatter).trimEnd();
  return `---\n${yamlStr}\n---\n\n${body.trimStart()}`;
}
