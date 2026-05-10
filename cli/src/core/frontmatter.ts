import { parse, stringify } from 'yaml';
import type { ParsedFile } from '../types.js';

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
