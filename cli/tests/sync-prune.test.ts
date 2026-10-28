import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';
import { MANIFEST_FILENAME, readManifest } from '../src/core/manifest.js';

function makeRepo(base: string): string {
  mkdirSync(join(base, 'agent', 'rules'), { recursive: true });
  mkdirSync(join(base, 'agent', 'commands'), { recursive: true });
  mkdirSync(join(base, 'agent', 'skills'), { recursive: true });
  mkdirSync(join(base, 'agent', 'mcp'), { recursive: true });
  writeFileSync(
    join(base, 'agent', 'mcp', 'mcp.dev.json'),
    JSON.stringify({ servers: {} }),
  );
  return base;
}

function writeRule(repoRoot: string, name: string): void {
  writeFileSync(
    join(repoRoot, 'agent', 'rules', `${name}.md`),
    `---\nname: ${name}\ndescription: Test rule\ntype: rule\ncompatible_tools:\n  - cursor\n---\n\n# ${name}\n`,
  );
}

function writeCommand(repoRoot: string, name: string): void {
  writeFileSync(
    join(repoRoot, 'agent', 'commands', `${name}.md`),
    `---\ndescription: Test command\n---\n\nCommand body.\n`,
  );
}

function writeSkillDir(repoRoot: string, name: string): void {
  mkdirSync(join(repoRoot, 'agent', 'skills', name), { recursive: true });
  writeFileSync(
    join(repoRoot, 'agent', 'skills', name, 'SKILL.md'),
    `---\ndescription: Test skill\ncompatible_tools:\n  - claude\n---\n\nSkill body.\n`,
  );
}

function writeAgentSync(repoRoot: string, state: object): void {
  writeFileSync(join(repoRoot, '.agent-sync.json'), JSON.stringify(state, null, 2));
}

function userState(rules: string[], commands: string[] = [], skills: string[] = []) {
  return {
    version: 1,
    cursor: { rules: [], commands: [], skills: [], mcp: [] },
    claude: { rules: [], commands: [], skills: [], mcp: [] },
    'cursor-user': { rules: [], commands: [], skills: [], mcp: [] },
    'claude-user': { rules, commands, skills, mcp: [] },
  };
}

function cursorWsState(rules: string[], commands: string[] = [], skills: string[] = []) {
  return {
    version: 1,
    cursor: { rules, commands, skills, mcp: [] },
    claude: { rules: [], commands: [], skills: [], mcp: [] },
    'cursor-user': { rules: [], commands: [], skills: [], mcp: [] },
    'claude-user': { rules: [], commands: [], skills: [], mcp: [] },
  };
}

describe('prune: removing items cleans up destination files', () => {
  let tmp: string;
  let userDir: string;

  beforeEach(() => {
    const base = join(tmpdir(), `prune-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    tmp = join(base, 'repo');
    userDir = join(base, 'home');
    mkdirSync(tmp, { recursive: true });
    mkdirSync(userDir, { recursive: true });
    makeRepo(tmp);
  });

  function sync(state: object) {
    writeAgentSync(tmp, state);
    return runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });
  }

  it('removes a claude-user rule .md when unticked', () => {
    writeRule(tmp, 'rule-a');
    writeRule(tmp, 'rule-b');
    sync(userState(['rule-a', 'rule-b']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-a.md'))).toBe(true);
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-b.md'))).toBe(true);

    const result = sync(userState(['rule-a']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-a.md'))).toBe(true);
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-b.md'))).toBe(false);
    expect(result.removed).toContain('~/.claude/rules/rule-b.md');
  });

  it('removes old file and creates new file when rule is renamed', () => {
    writeRule(tmp, 'old-rule');
    sync(userState(['old-rule']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'old-rule.md'))).toBe(true);

    // Rename source file
    const oldPath = join(tmp, 'agent', 'rules', 'old-rule.md');
    const newPath = join(tmp, 'agent', 'rules', 'new-rule.md');
    writeFileSync(newPath, readFileSync(oldPath));

    const result = sync(userState(['new-rule']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'new-rule.md'))).toBe(true);
    expect(existsSync(join(userDir, '.claude', 'rules', 'old-rule.md'))).toBe(false);
    expect(result.removed).toContain('~/.claude/rules/old-rule.md');
    expect(result.created).toContain('~/.claude/rules/new-rule.md');
  });

  it('removes a cursor workspace command when unticked', () => {
    writeCommand(tmp, 'cmd-a');
    writeCommand(tmp, 'cmd-b');
    sync(cursorWsState([], ['cmd-a', 'cmd-b']));
    expect(existsSync(join(tmp, '.cursor', 'commands', 'cmd-a.md'))).toBe(true);
    expect(existsSync(join(tmp, '.cursor', 'commands', 'cmd-b.md'))).toBe(true);

    const result = sync(cursorWsState([], ['cmd-a']));
    expect(existsSync(join(tmp, '.cursor', 'commands', 'cmd-a.md'))).toBe(true);
    expect(existsSync(join(tmp, '.cursor', 'commands', 'cmd-b.md'))).toBe(false);
    expect(result.removed).toContain('.cursor/commands/cmd-b.md');
  });

  it('removes a skill directory recursively when unticked', () => {
    writeSkillDir(tmp, 'my-skill');
    writeSkillDir(tmp, 'other-skill');
    sync(userState([], [], ['my-skill', 'other-skill']));
    expect(existsSync(join(userDir, '.claude', 'skills', 'my-skill'))).toBe(true);
    expect(existsSync(join(userDir, '.claude', 'skills', 'other-skill'))).toBe(true);

    const result = sync(userState([], [], ['my-skill']));
    expect(existsSync(join(userDir, '.claude', 'skills', 'my-skill'))).toBe(true);
    expect(existsSync(join(userDir, '.claude', 'skills', 'other-skill'))).toBe(false);
    expect(result.removed).toContain('~/.claude/skills/other-skill');
  });

  it('preserves user-authored files not tracked in the manifest', () => {
    writeRule(tmp, 'rule-a');
    sync(userState(['rule-a']));

    // User creates their own file outside the manifest
    writeFileSync(join(userDir, '.claude', 'rules', 'manual.md'), '# manual\n');

    sync(userState(['rule-a']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'manual.md'))).toBe(true);
  });

  it('--check mode reports removed paths and does not delete them', () => {
    writeRule(tmp, 'rule-a');
    writeRule(tmp, 'rule-b');
    sync(userState(['rule-a', 'rule-b']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-b.md'))).toBe(true);

    writeAgentSync(tmp, userState(['rule-a']));
    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: true, userDir });
    expect(result.removed).toContain('~/.claude/rules/rule-b.md');
    // File must still be there — check mode is read-only
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-b.md'))).toBe(true);
  });

  it('does not prune anything on first run with no manifest', () => {
    // Manually plant a stale file before any sync
    mkdirSync(join(userDir, '.claude', 'rules'), { recursive: true });
    writeFileSync(join(userDir, '.claude', 'rules', 'stale.md'), '# stale\n');

    writeRule(tmp, 'rule-a');
    const result = sync(userState(['rule-a']));

    expect(existsSync(join(userDir, '.claude', 'rules', 'stale.md'))).toBe(true);
    expect(result.removed).toHaveLength(0);
  });

  it('prunes all tracked files when config has empty arrays', () => {
    writeRule(tmp, 'rule-a');
    sync(userState(['rule-a']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-a.md'))).toBe(true);

    const result = sync(userState([]));
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-a.md'))).toBe(false);
    expect(result.removed).toContain('~/.claude/rules/rule-a.md');
  });

  it('does not prune when scope key is absent from .agent-sync.json', () => {
    writeRule(tmp, 'rule-a');
    sync(userState(['rule-a']));
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-a.md'))).toBe(true);

    // Sync with 'claude-user' key entirely absent
    writeAgentSync(tmp, {
      version: 1,
      cursor: { rules: [], commands: [], skills: [], mcp: [] },
      claude: { rules: [], commands: [], skills: [], mcp: [] },
    });
    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-a.md'))).toBe(true);
    expect(result.removed).toHaveLength(0);
  });

  it('--no-prune skips deletion and does not update manifest', () => {
    writeRule(tmp, 'rule-a');
    writeRule(tmp, 'rule-b');
    // First normal sync to establish manifest
    sync(userState(['rule-a', 'rule-b']));

    writeAgentSync(tmp, userState(['rule-a']));
    runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir, prune: false });

    // Orphan is preserved
    expect(existsSync(join(userDir, '.claude', 'rules', 'rule-b.md'))).toBe(true);
    // Manifest still shows both (unchanged because prune was skipped)
    const manifest = readManifest(join(userDir, '.claude'));
    expect(manifest.files).toContain('rules/rule-b.md');
  });

  it('updates manifest after each sync', () => {
    writeRule(tmp, 'rule-a');
    writeRule(tmp, 'rule-b');
    sync(userState(['rule-a', 'rule-b']));

    let manifest = readManifest(join(userDir, '.claude'));
    expect(manifest.files).toContain('rules/rule-a.md');
    expect(manifest.files).toContain('rules/rule-b.md');

    sync(userState(['rule-a']));
    manifest = readManifest(join(userDir, '.claude'));
    expect(manifest.files).toContain('rules/rule-a.md');
    expect(manifest.files).not.toContain('rules/rule-b.md');
  });

  it('manifest is written under .sync-agents.json at scope base', () => {
    writeRule(tmp, 'rule-a');
    sync(userState(['rule-a']));
    const manifestPath = join(userDir, '.claude', MANIFEST_FILENAME);
    expect(existsSync(manifestPath)).toBe(true);
    const raw = JSON.parse(readFileSync(manifestPath, 'utf-8'));
    expect(raw.version).toBe(1);
    expect(raw.files).toContain('rules/rule-a.md');
  });
});

describe('empty scopes write nothing', () => {
  let repo: string;
  let project: string;
  let userDir: string;

  beforeEach(() => {
    const base = join(tmpdir(), `empty-scope-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    repo = join(base, 'repo');
    project = join(base, 'project');
    userDir = join(base, 'home');
    for (const dir of ['rules', 'commands', 'skills', 'mcp']) {
      mkdirSync(join(repo, 'agent', dir), { recursive: true });
    }
    mkdirSync(project, { recursive: true });
    mkdirSync(userDir, { recursive: true });
    writeFileSync(join(repo, 'agent', 'mcp', 'mcp.dev.json'), JSON.stringify({ servers: {} }));
    writeFileSync(join(repo, 'agent', 'rules', 'rule-a.md'), '---\ndescription: A\n---\n\nA.\n');
  });

  function writeAgentSync(state: object): void {
    writeFileSync(join(repo, '.agent-sync.json'), JSON.stringify(state));
  }

  it('creates no files in a project when its scopes select nothing', () => {
    writeAgentSync({
      version: 1,
      cursor: { rules: [], commands: [], skills: [], mcp: ['*'] },
      claude: { rules: [], commands: [], skills: [], mcp: ['*'] },
    });

    const result = runSync({ configRoot: repo, workspaceRoot: project, check: false, userDir });

    expect(result.errors).toEqual([]);
    expect(readdirSync(project)).toEqual([]);
  });

  it('removes the manifest once a scope is emptied', () => {
    writeAgentSync({ version: 1, cursor: { rules: ['rule-a'] } });
    runSync({ configRoot: repo, workspaceRoot: project, check: false, userDir });
    expect(existsSync(join(project, '.cursor', MANIFEST_FILENAME))).toBe(true);

    writeAgentSync({ version: 1, cursor: { rules: [] } });
    const result = runSync({ configRoot: repo, workspaceRoot: project, check: false, userDir });

    expect(result.removed).toContain('.cursor/rules/rule-a.mdc');
    expect(existsSync(join(project, '.cursor', MANIFEST_FILENAME))).toBe(false);
  });
});
