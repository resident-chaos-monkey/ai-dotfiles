import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';
import { writeManagedSection } from '../src/installers/claude.js';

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
    `---\nname: ${name}\ndescription: Test rule\ntype: rule\ncompatible_tools:\n  - cursor\n---\n\n${body}`,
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
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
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
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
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
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['missing-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
    expect(result.errors).toContain('.claude.rules: "missing-rule" not found in agent/rules/');
  });

  it('check mode detects missing .claude/CLAUDE.md', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: true });
    expect(result.created).toContain('.claude/CLAUDE.md');
    expect(existsSync(join(tmp, '.claude', 'CLAUDE.md'))).toBe(false);
  });

  it('cursor rules still write to .cursor/rules/ and not .claude/CLAUDE.md', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
      claude: { rules: [], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
    expect(result.errors).toEqual([]);
    expect(existsSync(join(tmp, '.cursor', 'rules', 'my-rule.mdc'))).toBe(true);
    expect(existsSync(join(tmp, '.claude', 'CLAUDE.md'))).toBe(false);
  });
});

describe('writeManagedSection', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = join(tmpdir(), `managed-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    mkdirSync(tmp, { recursive: true });
  });

  it('creates CLAUDE.md with managed block when file does not exist', () => {
    const target = join(tmp, 'CLAUDE.md');
    const verb = writeManagedSection(['rule-a', 'rule-b'], target);

    expect(verb).toBe('created');
    const content = readFileSync(target, 'utf-8');
    expect(content).toContain('<!-- sync-agents:begin -->');
    expect(content).toContain('@rules/rule-a.mdc');
    expect(content).toContain('@rules/rule-b.mdc');
    expect(content).toContain('<!-- sync-agents:end -->');
  });

  it('preserves user content outside the managed block', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeFileSync(target, 'My custom instructions.\n');

    writeManagedSection(['rule-a'], target);

    const content = readFileSync(target, 'utf-8');
    expect(content).toContain('My custom instructions.');
    expect(content).toContain('@rules/rule-a.mdc');
  });

  it('replaces existing managed block without duplicating it', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeManagedSection(['rule-a'], target);
    writeManagedSection(['rule-a', 'rule-b'], target);

    const content = readFileSync(target, 'utf-8');
    const beginCount = (content.match(/<!-- sync-agents:begin -->/g) ?? []).length;
    expect(beginCount).toBe(1);
    expect(content).toContain('@rules/rule-b.mdc');
  });

  it('is idempotent', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeManagedSection(['rule-a'], target);
    const after1 = readFileSync(target, 'utf-8');
    const verb = writeManagedSection(['rule-a'], target);

    expect(verb).toBe('unchanged');
    expect(readFileSync(target, 'utf-8')).toBe(after1);
  });

  it('removes managed block when rule list is empty', () => {
    const target = join(tmp, 'CLAUDE.md');
    writeFileSync(target, 'My notes.\n');
    writeManagedSection(['rule-a'], target);
    writeManagedSection([], target);

    const content = readFileSync(target, 'utf-8');
    expect(content).not.toContain('sync-agents:begin');
    expect(content).toContain('My notes.');
  });

  it('check mode does not write the file', () => {
    const target = join(tmp, 'CLAUDE.md');
    const verb = writeManagedSection(['rule-a'], target, { dryRun: true });

    expect(verb).toBe('created');
    expect(existsSync(target)).toBe(false);
  });
});

describe('user-level claude-user rules → ~/.claude/ managed section', () => {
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
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: [], commands: [], skills: [], mcp: [] },
      'cursor-user': { rules: [], commands: [], skills: [], mcp: [] },
      'claude-user': { rules, commands: [], skills: [], mcp: [] },
    });
  }

  it('writes .mdc files and managed section in CLAUDE.md', () => {
    writeRule(tmp, 'my-rule');
    agentSync(['my-rule']);

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    expect(result.errors).toEqual([]);
    expect(existsSync(join(userDir, '.claude', 'rules', 'my-rule.mdc'))).toBe(true);
    const claudeMd = readFileSync(join(userDir, '.claude', 'CLAUDE.md'), 'utf-8');
    expect(claudeMd).toContain('@rules/my-rule.mdc');
  });

  it('adds profile items only when that profile is active', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      'claude-user': { rules: [], commands: [], skills: [], mcp: [] },
      profiles: { personal: { 'claude-user': { rules: ['my-rule'] } } },
    });
    const rulePath = join(userDir, '.claude', 'rules', 'my-rule.mdc');

    runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir, profile: 'work' });
    expect(existsSync(rulePath)).toBe(false);

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir, profile: 'personal' });
    expect(result.errors).toEqual([]);
    expect(existsSync(rulePath)).toBe(true);
  });

  it('preserves existing user content in ~/.claude/CLAUDE.md', () => {
    mkdirSync(join(userDir, '.claude'), { recursive: true });
    writeFileSync(join(userDir, '.claude', 'CLAUDE.md'), 'My personal notes.\n');
    writeRule(tmp, 'my-rule');
    agentSync(['my-rule']);

    runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    const content = readFileSync(join(userDir, '.claude', 'CLAUDE.md'), 'utf-8');
    expect(content).toContain('My personal notes.');
    expect(content).toContain('@rules/my-rule.mdc');
  });

  it('check mode reports CLAUDE.md as created without writing it', () => {
    writeRule(tmp, 'my-rule');
    agentSync(['my-rule']);

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: true, userDir });

    expect(result.created).toContain('~/.claude/CLAUDE.md');
    expect(existsSync(join(userDir, '.claude', 'CLAUDE.md'))).toBe(false);
  });
});

