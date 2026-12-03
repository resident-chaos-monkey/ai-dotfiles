import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';
import { removeManagedSection } from '../src/installers/claude.js';

function makeRepo(base: string): string {
  mkdirSync(join(base, 'agent', 'rules'), { recursive: true });
  mkdirSync(join(base, 'agent', 'commands'), { recursive: true });
  mkdirSync(join(base, 'agent', 'mcp'), { recursive: true });
  mkdirSync(join(base, 'agent', 'skills'), { recursive: true });
  writeFileSync(
    join(base, 'agent', 'mcp', 'mcp.dev.json'),
    JSON.stringify({ servers: {} }),
  );
  return base;
}

function writeRule(repoRoot: string, name: string, body = `# ${name}\n\nRule body.\n`): void {
  writeFileSync(
    join(repoRoot, 'agent', 'rules', `${name}.md`),
    `---\nname: ${name}\ndescription: Test rule\ntype: rule\ncompatible_tools:\n  - grok\n---\n\n${body}`,
  );
}

function writeAgentSync(repoRoot: string, state: object): void {
  writeFileSync(join(repoRoot, '.agent-sync.json'), JSON.stringify(state, null, 2));
}

describe('sync claude.rules → .claude/CLAUDE.md', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = join(tmpdir(), `sync-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    mkdirSync(tmp, { recursive: true });
    makeRepo(tmp);
  });

  it('writes rules body to .claude/CLAUDE.md', () => {
    writeRule(tmp, 'my-rule', 'Do the thing.\n');
    writeAgentSync(tmp, {
      version: 1,
      grok: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });

    expect(result.errors).toEqual([]);
    const target = join(tmp, '.claude', 'CLAUDE.md');
    expect(existsSync(target)).toBe(true);
    const content = readFileSync(target, 'utf-8');
    expect(content).toContain('Do the thing.');
    // frontmatter stripped — key should not appear
    expect(content).not.toContain('compatible_tools');
  });

  it('concatenates multiple rules separated by ---', () => {
    writeRule(tmp, 'rule-a', 'Body A.\n');
    writeRule(tmp, 'rule-b', 'Body B.\n');
    writeAgentSync(tmp, {
      version: 1,
      grok: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['rule-a', 'rule-b'], commands: [], skills: [], mcp: [] },
    });

    runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });

    const content = readFileSync(join(tmp, '.claude', 'CLAUDE.md'), 'utf-8');
    expect(content).toContain('Body A.');
    expect(content).toContain('Body B.');
    expect(content).toContain('---');
  });

  it('reports error for missing rule id', () => {
    writeAgentSync(tmp, {
      version: 1,
      grok: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['missing-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
    expect(result.errors).toContain('.claude.rules: "missing-rule" not found in agent/rules/');
  });

  it('check mode detects missing .claude/CLAUDE.md', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      grok: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: true });
    expect(result.created).toContain('.claude/CLAUDE.md');
    expect(existsSync(join(tmp, '.claude', 'CLAUDE.md'))).toBe(false);
  });

  it('grok rules write to .cursor/rules/ (desktop) and .grok/rules/ (CLI), not .claude/CLAUDE.md', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      grok: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
      claude: { rules: [], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
    expect(result.errors).toEqual([]);
    expect(existsSync(join(tmp, '.cursor', 'rules', 'my-rule.mdc'))).toBe(true);
    expect(existsSync(join(tmp, '.grok', 'rules', 'my-rule.md'))).toBe(true);
    expect(existsSync(join(tmp, '.claude', 'CLAUDE.md'))).toBe(false);
  });
});

describe('removeManagedSection', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = join(tmpdir(), `managed-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    mkdirSync(tmp, { recursive: true });
  });

  const block = '<!-- sync-agents:begin -->\n@rules/rule-a.mdc\n<!-- sync-agents:end -->\n';

  it('removes the old import block and keeps user content', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeFileSync(target, `${block}\nMy notes.\n`);

    expect(removeManagedSection(target)).toBe('updated');
    expect(readFileSync(target, 'utf-8')).toBe('My notes.\n');
  });

  it('leaves a file without the block unchanged', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeFileSync(target, 'My notes.\n');

    expect(removeManagedSection(target)).toBe('unchanged');
    expect(readFileSync(target, 'utf-8')).toBe('My notes.\n');
  });

  it('does nothing when the file does not exist', () => {
    const target = join(tmp, 'CLAUDE.md');
    expect(removeManagedSection(target)).toBe('unchanged');
    expect(existsSync(target)).toBe(false);
  });

  it('check mode does not write the file', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeFileSync(target, block);

    expect(removeManagedSection(target, { dryRun: true })).toBe('updated');
    expect(readFileSync(target, 'utf-8')).toBe(block);
  });
});

describe('user-level claude-user rules → ~/.claude/rules/*.md', () => {
  let tmp: string;
  let userDir: string;

  beforeEach(() => {
    const base = join(tmpdir(), `user-sync-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    tmp = join(base, 'repo');
    userDir = join(base, 'home');
    mkdirSync(tmp, { recursive: true });
    mkdirSync(userDir, { recursive: true });
    makeRepo(tmp);
  });

  function agentSync(rules: string[]) {
    writeAgentSync(tmp, {
      version: 1,
      grok: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: [], commands: [], skills: [], mcp: [] },
      'grok-user': { rules: [], commands: [], skills: [], mcp: [] },
      'claude-user': { rules, commands: [], skills: [], mcp: [] },
    });
  }

  it('writes .md files and does not touch ~/.claude/CLAUDE.md', () => {
    writeRule(tmp, 'my-rule');
    agentSync(['my-rule']);

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    expect(result.errors).toEqual([]);
    const content = readFileSync(join(userDir, '.claude', 'rules', 'my-rule.md'), 'utf-8');
    expect(content).toContain('Rule body.');
    expect(content).not.toContain('alwaysApply');
    expect(existsSync(join(userDir, '.claude', 'CLAUDE.md'))).toBe(false);
  });

  it('turns globs into Claude paths frontmatter', () => {
    writeFileSync(
      join(tmp, 'agent', 'rules', 'scoped.md'),
      '---\nname: scoped\ndescription: Scoped\nglobs:\n  - "**/*.ts"\n  - "**/*.py"\n---\n\nBody.\n',
    );
    agentSync(['scoped']);

    runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    const content = readFileSync(join(userDir, '.claude', 'rules', 'scoped.md'), 'utf-8');
    expect(content.startsWith('---\npaths:\n  - "**/*.ts"\n  - "**/*.py"\n---\n')).toBe(true);
    expect(content).not.toContain('globs');
  });

  it('migrates an old .mdc install: prunes the .mdc file and removes the import block', () => {
    writeRule(tmp, 'my-rule');
    agentSync(['my-rule']);
    const claudeDir = join(userDir, '.claude');
    mkdirSync(join(claudeDir, 'rules'), { recursive: true });
    writeFileSync(join(claudeDir, 'rules', 'my-rule.mdc'), 'old');
    writeFileSync(
      join(claudeDir, '.sync-agents.json'),
      JSON.stringify({ version: 1, files: ['rules/my-rule.mdc'], dirs: [] }),
    );
    writeFileSync(
      join(claudeDir, 'CLAUDE.md'),
      '<!-- sync-agents:begin -->\n@rules/my-rule.mdc\n<!-- sync-agents:end -->\n\nMy notes.\n',
    );

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    expect(result.errors).toEqual([]);
    expect(result.removed).toContain('~/.claude/rules/my-rule.mdc');
    expect(existsSync(join(claudeDir, 'rules', 'my-rule.mdc'))).toBe(false);
    expect(existsSync(join(claudeDir, 'rules', 'my-rule.md'))).toBe(true);
    expect(readFileSync(join(claudeDir, 'CLAUDE.md'), 'utf-8')).toBe('My notes.\n');
  });

  it('adds profile items only when that profile is active', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      'claude-user': { rules: [], commands: [], skills: [], mcp: [] },
      profiles: { personal: { 'claude-user': { rules: ['my-rule'] } } },
    });
    const rulePath = join(userDir, '.claude', 'rules', 'my-rule.md');

    runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir, profile: 'work' });
    expect(existsSync(rulePath)).toBe(false);

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir, profile: 'personal' });
    expect(result.errors).toEqual([]);
    expect(existsSync(rulePath)).toBe(true);
  });

  it('check mode reports the rule as created without writing it', () => {
    writeRule(tmp, 'my-rule');
    agentSync(['my-rule']);

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: true, userDir });

    expect(result.created).toContain('~/.claude/rules/my-rule.md');
    expect(existsSync(join(userDir, '.claude', 'rules', 'my-rule.md'))).toBe(false);
  });
});
