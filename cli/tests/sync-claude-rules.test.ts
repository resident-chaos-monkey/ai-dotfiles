import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';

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

function writeRule(repoRoot: string, name: string): void {
  writeFileSync(
    join(repoRoot, 'agent', 'rules', `${name}.md`),
    `---\nname: ${name}\ndescription: Test rule\ntype: rule\ncompatible_tools:\n  - cursor\n---\n\n# ${name}\n\nRule body.\n`,
  );
}

function writeAgentSync(repoRoot: string, state: object): void {
  writeFileSync(join(repoRoot, '.agent-sync.json'), JSON.stringify(state, null, 2));
}

describe('sync claude.rules', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = join(tmpdir(), `sync-test-${Date.now()}`);
    mkdirSync(tmp, { recursive: true });
    makeRepo(tmp);
  });

  it('writes rules to .claude/commands/ when claude.rules is set', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ repoRoot: tmp, check: false });

    expect(result.errors).toEqual([]);
    const target = join(tmp, '.claude', 'commands', 'my-rule.md');
    expect(existsSync(target)).toBe(true);
    expect(readFileSync(target, 'utf-8')).toContain('Rule body.');
  });

  it('reports error for missing rule id in claude.rules', () => {
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['missing-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ repoRoot: tmp, check: false });
    expect(result.errors).toContain('claude.rules: "missing-rule" not found in agent/rules/');
  });

  it('check mode detects out-of-sync claude rule', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ repoRoot: tmp, check: true });
    expect(result.created).toContain('.claude/commands/my-rule.md');
  });

  it('cursor rules still write to .cursor/rules/', () => {
    writeRule(tmp, 'my-rule');
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
      claude: { rules: [], commands: [], skills: [], mcp: [] },
    });

    const result = runSync({ repoRoot: tmp, check: false });
    expect(result.errors).toEqual([]);
    expect(existsSync(join(tmp, '.cursor', 'rules', 'my-rule.mdc'))).toBe(true);
    expect(existsSync(join(tmp, '.claude', 'commands', 'my-rule.md'))).toBe(false);
  });
});
