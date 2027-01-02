import { basename, extname } from 'path';
import { parseFrontmatter } from './frontmatter.js';

export interface SkillFile {
  /** Path inside the skill folder. */
  path: string;
  /** Git blob hash of the content. */
  sha: string;
  executable: boolean;
  content: Buffer;
}

export interface Finding {
  rule:
    | 'hidden-characters'
    | 'runs-on-load'
    | 'binary'
    | 'script'
    | 'package-manifest'
    | 'install-command'
    | 'domain';
  path: string;
  detail: string;
}

const SCRIPT_EXTENSIONS = new Set([
  '.sh', '.bash', '.zsh', '.fish', '.command', '.ps1', '.bat', '.cmd', '.vbs', '.applescript', '.scpt',
  '.js', '.cjs', '.mjs', '.jsx', '.ts', '.cts', '.mts', '.tsx', '.py', '.pyw', '.pth', '.rb', '.pl', '.php', '.lua', '.swift', '.go', '.rs',
]);
const MANIFESTS = new Set([
  'package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', '.npmrc',
  'pyproject.toml', 'setup.cfg', 'uv.lock', 'poetry.lock', 'pipfile', 'pipfile.lock', 'gemfile', 'go.mod',
  'cargo.toml', 'makefile', 'dockerfile', 'brewfile', '.mcp.json', 'mcp.json', 'hooks.json', 'plugin.json',
]);
const REQUIREMENTS = /^requirements.*\.txt$/;
/** Zero-width, direction-changing and tag characters, and control characters other than tab and newlines. */
const HIDDEN =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e0fff}]/gu;
/** A zero-width joiner inside an emoji is normal. */
const EMOJI_JOINER = /(?<=[\p{Extended_Pictographic}\ufe0f\u{1f3fb}-\u{1f3ff}])\u200d(?=\p{Extended_Pictographic})/gu;
/** Claude Code runs !`command` and ```! blocks while it loads a skill, before the model reads it. */
const RUNS_ON_LOAD = /(?:^|\s)!`[^`\n]+`|^\s*```!.*$/gm;
const INSTALL_COMMAND =
  /\b(?:npx|uvx|pipx|bunx|(?:npm|pnpm|yarn|bun)\s+(?:i|install|add|dlx|exec|create)|pip3?\s+install|uv\s+(?:add|pip|tool)|brew\s+install|apt(?:-get)?\s+install|gem\s+install|go\s+install|cargo\s+install|skills\s+add|(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?\w*sh)\b/;
const URL_HOST = /\b(?:https?|wss?|ftp):\/\/(?:[^\s/@"'`<>]+@)?([^\s/:?#"'`<>)\]}\\,]+)/gi;

const codePoint = (char: string): string =>
  `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`;

/** Makes untrusted text safe to print: hidden characters and terminal escapes are shown, not obeyed. */
export function printable(text: string): string {
  // A lone carriage return would let later text overwrite the start of the line.
  return text.replace(HIDDEN, (char) => `<${codePoint(char)}>`).replace(/\r(?!\n)/g, '<U+000D>');
}

export function isText(content: Buffer): boolean {
  return !content.includes(0) && Buffer.from(content.toString('utf-8'), 'utf-8').equals(content);
}

function auditText(path: string, text: string): Finding[] {
  const findings: Finding[] = [];
  const add = (rule: Finding['rule'], detail: string): void => {
    findings.push({ rule, path, detail });
  };

  const hidden = new Map<string, number>();
  for (const [char] of text.replace(EMOJI_JOINER, '').matchAll(HIDDEN)) {
    hidden.set(codePoint(char), (hidden.get(codePoint(char)) ?? 0) + 1);
  }
  for (const [name, count] of hidden) add('hidden-characters', `${name} x${count} in ${path}`);

  for (const [command] of text.matchAll(RUNS_ON_LOAD)) add('runs-on-load', command.trim());
  for (const line of text.split('\n')) {
    if (INSTALL_COMMAND.test(line)) add('install-command', line.trim());
  }
  for (const [, host] of text.matchAll(URL_HOST)) add('domain', host.toLowerCase());

  if (basename(path) === 'SKILL.md') {
    const { frontmatter } = parseFrontmatter(text);
    for (const key of ['hooks', 'allowed-tools']) {
      if (frontmatter[key] !== undefined) add('runs-on-load', `${key}: ${JSON.stringify(frontmatter[key])}`);
    }
  }
  return findings;
}

function auditFile(file: SkillFile): Finding[] {
  const { path, content } = file;
  // The hash is part of the detail, so a changed script or manifest counts as a new finding.
  const version = `${path} (${file.sha.slice(0, 8)})`;
  if (!isText(content)) return [{ rule: 'binary', path, detail: version }];

  const findings = auditText(path, content.toString('utf-8'));
  const name = basename(path).toLowerCase();
  if (MANIFESTS.has(name) || REQUIREMENTS.test(name) || path.split('/').includes('node_modules')) {
    findings.push({ rule: 'package-manifest', path, detail: version });
  }
  const isScript =
    file.executable || SCRIPT_EXTENSIONS.has(extname(name)) || content.subarray(0, 2).toString() === '#!';
  if (isScript) findings.push({ rule: 'script', path, detail: version });
  return findings;
}

const keyOf = (finding: Finding): string => `${finding.rule}\n${finding.detail}`;

/** What a person should look at in `files`, leaving out anything the `approved` version already had. */
export function auditSkill(files: SkillFile[], approved: SkillFile[] = []): Finding[] {
  const seen = new Set(approved.flatMap(auditFile).map(keyOf));
  return files.flatMap(auditFile).filter((finding) => {
    const key = keyOf(finding);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
