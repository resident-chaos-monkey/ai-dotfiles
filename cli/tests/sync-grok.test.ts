import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { spawnSync } from 'child_process';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';
import { runDoctor } from '../src/commands/doctor.js';
import { desktopUserPluginRoot } from '../src/installers/grok-desktop.js';
import { GROK_BEGIN, GROK_END } from '../src/installers/grok-cli.js';

let repo: string;
let home: string;

beforeEach(() => {
  const tmp = join(tmpdir(), `grok-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  repo = join(tmp, 'repo');
  home = join(tmp, 'home');
  for (const dir of ['rules', 'commands', 'skills', 'mcp']) {
    mkdirSync(join(repo, 'agent', dir), { recursive: true });
  }
  mkdirSync(home, { recursive: true });
  writeServers({ docs: { command: 'npx' } });
});

function writeServers(servers: object): void {
  writeFileSync(join(repo, 'agent', 'mcp', 'mcp.dev.json'), JSON.stringify({ servers }));
}

function writeRule(name: string, body: string, extra = ''): void {
  writeFileSync(
    join(repo, 'agent', 'rules', `${name}.md`),
    `---\nname: ${name}\ndescription: Rule ${name}\ntype: rule\ncompatible_tools: [grok, claude]\n${extra}---\n\n${body}`,
  );
}

function writeSkill(name: string, frontmatterName = name): void {
  const dir = join(repo, 'agent', 'skills', name);
  mkdirSync(join(dir, 'references'), { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), `---\nname: ${frontmatterName}\ndescription: Skill ${name}\n---\n\nDo ${name}.\n`);
  writeFileSync(join(dir, 'references', 'notes.md'), 'Notes.\n');
}

function writeCommand(name: string, frontmatter: string, body = 'Run it.\n'): void {
  writeFileSync(join(repo, 'agent', 'commands', `${name}.md`), `---\n${frontmatter}---\n\n${body}`);
}

function writeState(state: object): void {
  writeFileSync(join(repo, '.agent-sync.json'), JSON.stringify({ version: 1, ...state }));
}

const sync = (check = false) =>
  runSync({ configRoot: repo, workspaceRoot: repo, userDir: home, check, profile: '' });
const doctor = () => runDoctor({ configRoot: repo, workspaceRoot: repo, userDir: home });
const read = (...parts: string[]) => readFileSync(join(...parts), 'utf-8');

describe('grok (workspace)', () => {
  it('writes each rule for both surfaces: .mdc for the desktop app, .md for the CLI', () => {
    writeRule('alpha', 'Body A.\n', 'globs: ["**/*.ts"]\n');
    writeState({ grok: { rules: ['alpha'] } });

    const result = sync();

    expect(result.errors).toEqual([]);
    const mdc = read(repo, '.cursor', 'rules', 'alpha.mdc');
    expect(mdc.startsWith('---\ndescription: Rule alpha\nglobs: "**/*.ts"\nalwaysApply: false\n---')).toBe(true);
    const md = read(repo, '.grok', 'rules', 'alpha.md');
    expect(md).toContain('Body A.');
    expect(md).not.toContain('globs');
    expect(sync().unchanged).toEqual(expect.arrayContaining(['.cursor/rules/alpha.mdc', '.grok/rules/alpha.md']));
  });

  it('puts skills and commands in the shared .agents/skills, and MCP in .cursor/mcp.json', () => {
    writeSkill('beta');
    writeCommand('ship-it', 'description: Ship the branch\nallowed-tools: Bash\n');
    writeState({ grok: { skills: ['beta'], commands: ['ship-it'], mcp: ['*'] } });

    const result = sync();

    expect(result.errors).toEqual([]);
    expect(read(repo, '.agents', 'skills', 'beta', 'references', 'notes.md')).toBe('Notes.\n');
    const command = read(repo, '.agents', 'skills', 'ship-it', 'SKILL.md');
    expect(command.startsWith('---\nname: ship-it\ndescription: Ship the branch\ndisable-model-invocation: true\n---')).toBe(true);
    expect(command).not.toContain('allowed-tools');
    expect(JSON.parse(read(repo, '.cursor', 'mcp.json')).mcpServers.docs).toEqual({ command: 'npx' });
    expect(existsSync(join(repo, '.grok', 'config.toml'))).toBe(false);
    expect(existsSync(join(repo, '.mcp.json'))).toBe(false);
  });

  it('removes everything it installed when the selection is emptied', () => {
    writeRule('alpha', 'Body A.\n');
    writeSkill('beta');
    writeState({ grok: { rules: ['alpha'], skills: ['beta'] } });
    sync();

    writeState({ grok: { rules: [], skills: [] } });
    const result = sync();

    expect(result.removed).toEqual(
      expect.arrayContaining(['.cursor/rules/alpha.mdc', '.grok/rules/alpha.md', '.agents/skills/beta']),
    );
    for (const dir of ['.cursor', '.grok', '.agents']) {
      expect(existsSync(join(repo, dir, '.sync-agents.json'))).toBe(false);
    }
  });

  it('never overwrites a skill folder it did not install', () => {
    writeSkill('beta');
    mkdirSync(join(repo, '.agents', 'skills', 'beta'), { recursive: true });
    writeFileSync(join(repo, '.agents', 'skills', 'beta', 'SKILL.md'), 'mine\n');
    writeState({ grok: { skills: ['beta'] } });

    const result = sync();

    expect(result.errors).toEqual([
      'grok.skills: .agents/skills/beta/ already exists and was not installed by sync-agents; left unchanged',
    ]);
    expect(read(repo, '.agents', 'skills', 'beta', 'SKILL.md')).toBe('mine\n');
  });

  it('refuses commands that cannot become skills', () => {
    writeSkill('beta');
    writeCommand('beta', 'description: Clash\n');
    writeCommand('bare', 'name: bare\n');
    writeCommand('Bad_Name', 'description: X\n');
    writeState({ grok: { skills: ['beta'], commands: ['beta', 'bare', 'Bad_Name'] } });

    const { errors } = sync();

    expect(errors).toContain('grok.commands: "beta" is also selected as a skill; both would write .agents/skills/beta/');
    expect(errors).toContain('grok.commands: agent/commands/bare.md: needs a description to become a skill');
    expect(errors).toContain(
      'grok.commands: agent/commands/Bad_Name.md: file name must be lowercase letters, numbers and hyphens to become a skill name',
    );
  });

  it('does nothing when the scope is absent, and writes nothing in check mode', () => {
    writeRule('alpha', 'Body A.\n');
    writeState({});
    sync();
    expect(existsSync(join(repo, '.cursor'))).toBe(false);

    writeState({ grok: { rules: ['alpha'] } });
    expect(sync(true).created).toContain('.grok/rules/alpha.md');
    expect(existsSync(join(repo, '.grok'))).toBe(false);
  });
});

describe('grok-user', () => {
  it('writes rules to the desktop plugin and a managed block in ~/.grok/AGENTS.md', () => {
    writeRule('alpha', 'Body A.\n');
    mkdirSync(join(home, '.grok'), { recursive: true });
    writeFileSync(join(home, '.grok', 'AGENTS.md'), '# Mine\n\nKeep me.\n');
    writeState({ 'grok-user': { rules: ['alpha'] } });

    const result = sync();

    expect(result.errors).toEqual([]);
    const plugin = desktopUserPluginRoot(home);
    expect(read(plugin, 'rules', 'alpha.mdc')).toContain('alwaysApply: true');
    expect(JSON.parse(read(plugin, '.cursor-plugin', 'plugin.json')).name).toBe('sync-agents');
    const agentsMd = read(home, '.grok', 'AGENTS.md');
    expect(agentsMd.startsWith('# Mine\n\nKeep me.\n\n' + GROK_BEGIN)).toBe(true);
    expect(agentsMd).toContain('Body A.');
    expect(agentsMd.trimEnd().endsWith(GROK_END)).toBe(true);

    writeState({ 'grok-user': { rules: [] } });
    sync();
    expect(read(home, '.grok', 'AGENTS.md')).toBe('# Mine\n\nKeep me.\n');
    expect(existsSync(join(plugin, 'rules', 'alpha.mdc'))).toBe(false);
  });

  it('deletes ~/.grok/AGENTS.md when the block was all it held', () => {
    writeRule('alpha', 'Body A.\n');
    writeState({ 'grok-user': { rules: ['alpha'] } });
    sync();
    writeState({ 'grok-user': { rules: [] } });
    sync();
    expect(existsSync(join(home, '.grok', 'AGENTS.md'))).toBe(false);
  });

  it('shares ~/.agents/skills with marketplace skills without touching them', () => {
    writeSkill('beta');
    mkdirSync(join(home, '.agents', 'skills', 'marketplace-skill'), { recursive: true });
    writeState({ 'grok-user': { skills: ['beta'], mcp: ['*'] } });
    sync();
    expect(existsSync(join(home, '.agents', 'skills', 'beta', 'SKILL.md'))).toBe(true);
    expect(JSON.parse(read(home, '.cursor', 'mcp.json')).mcpServers.docs).toBeDefined();

    writeState({ 'grok-user': { skills: [] } });
    sync();
    expect(existsSync(join(home, '.agents', 'skills', 'beta'))).toBe(false);
    expect(existsSync(join(home, '.agents', 'skills', 'marketplace-skill'))).toBe(true);
  });
});

describe('doctor for grok scopes', () => {
  const IGNORED_WARNING =
    '.agents/skills is gitignored here; commit it so Grok Bot and Grok Build cloud agents, which work on a clone, can see the grok skills';
  const gitInit = () => spawnSync('git', ['init', '-q', repo], { stdio: 'ignore' });

  it('warns when a project gitignores .agents/ but selects grok skills', () => {
    gitInit();
    writeFileSync(join(repo, '.gitignore'), '.agents/\n');
    writeSkill('beta');
    writeState({ grok: { skills: ['beta'] } });
    expect(doctor().warnings).toContain(IGNORED_WARNING);
  });

  it('warns when a project gitignores .cursor/ but selects grok rules', () => {
    gitInit();
    writeFileSync(join(repo, '.gitignore'), '.cursor/\n');
    writeRule('alpha', 'Body.\n');
    writeState({ grok: { rules: ['alpha'] } });
    expect(doctor().warnings).toContain(
      '.cursor/rules is gitignored here; commit it so Grok Bot and Grok Build cloud agents, which work on a clone, can see the grok rules',
    );
  });

  it('accepts ignoring the rest of .cursor/ while committing .cursor/rules', () => {
    gitInit();
    writeFileSync(join(repo, '.gitignore'), '.cursor/*\n!.cursor/rules/\n!.cursor/.sync-agents.json\n');
    writeRule('alpha', 'Body.\n');
    writeState({ grok: { rules: ['alpha'] } });
    expect(doctor().warnings.some((w) => w.startsWith('.cursor/rules is gitignored'))).toBe(false);
  });

  it('does not warn when .agents/skills is committed, or outside a git repo', () => {
    writeSkill('beta');
    writeState({ grok: { skills: ['beta'] } });
    expect(doctor().warnings).not.toContain(IGNORED_WARNING);
    gitInit();
    expect(doctor().warnings).not.toContain(IGNORED_WARNING);
  });

  it('warns that the CLI ignores a rule’s globs', () => {
    writeRule('scoped', 'Body.\n', 'globs: ["**/*.ts"]\n');
    writeState({ grok: { rules: ['scoped'] } });
    expect(doctor().warnings.some((w) => w.startsWith('grok.rules: "scoped" has globs or paths'))).toBe(true);
  });

  it('warns when a skill is also synced for Claude Code at the same level', () => {
    writeSkill('beta');
    writeState({ 'grok-user': { skills: ['beta'] }, profiles: { personal: { 'claude-user': { skills: ['beta'] } } } });
    expect(doctor().warnings).toContain(
      'grok-user.skills: "beta" is also synced to ~/.claude/skills, which Grok Build reads too, so it loads twice; select it for claude-user only',
    );
  });

  it('errors when a skill name does not match its folder', () => {
    writeSkill('beta', 'other');
    writeState({ grok: { skills: ['beta'] } });
    expect(doctor().errors).toContain('grok.skills: "beta" SKILL.md name must equal its folder name for Grok Build');
  });

  it('checks commands that become skills', () => {
    writeCommand('args', 'description: Uses args\n', 'Fix $ARGUMENTS.\n');
    writeCommand('bare', 'name: bare\n');
    writeState({ grok: { commands: ['args', 'bare'] } });
    const { errors, warnings } = doctor();
    expect(warnings.some((w) => w.startsWith('grok.commands: "args" uses $ARGUMENTS'))).toBe(true);
    expect(errors).toContain('grok.commands: "bare" needs a description to become a skill');
  });

  it('warns when the same MCP server goes to Grok Build and Claude Code', () => {
    writeState({ grok: { mcp: ['*'] }, claude: { mcp: ['docs'] } });
    expect(doctor().warnings).toContain(
      "grok.mcp: docs also synced for claude; Grok Build CLI reads Claude Code's MCP config too, so it may list them twice",
    );
  });
});
