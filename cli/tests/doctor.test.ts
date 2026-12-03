import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runDoctor } from '../src/commands/doctor.js';

describe('runDoctor', () => {
  let repo: string;
  let userDir: string;

  beforeEach(() => {
    const base = join(tmpdir(), `doctor-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    repo = join(base, 'repo');
    userDir = join(base, 'home');
    for (const dir of ['rules', 'commands', 'skills', 'mcp']) {
      mkdirSync(join(repo, 'agent', dir), { recursive: true });
    }
    mkdirSync(userDir, { recursive: true });
    writeFileSync(join(repo, 'agent', 'mcp', 'mcp.dev.json'), JSON.stringify({ servers: {} }));
  });

  function writeRule(name: string, frontmatter: string): void {
    writeFileSync(join(repo, 'agent', 'rules', `${name}.md`), `---\n${frontmatter}\n---\n\nBody.\n`);
  }

  function writeAgentSync(state: object): void {
    writeFileSync(join(repo, '.agent-sync.json'), JSON.stringify(state));
  }

  const doctor = () => runDoctor({ configRoot: repo, workspaceRoot: repo, userDir });

  it('passes a clean setup', () => {
    writeRule('ok', 'description: Fine\ncompatible_tools: [grok, claude]');
    writeAgentSync({ version: 1, grok: { rules: ['ok'] }, 'claude-user': { rules: ['ok'] } });

    expect(doctor()).toEqual({ errors: [], warnings: [] });
  });

  it('reports a missing .agent-sync.json', () => {
    expect(doctor().errors[0]).toMatch(/No .agent-sync.json/);
  });

  it('reports ids that do not exist, in base scopes and profiles', () => {
    writeAgentSync({
      version: 1,
      grok: { rules: ['nope'], mcp: ['ghost'] },
      profiles: { personal: { 'claude-user': { skills: ['missing'] } } },
    });

    const { errors } = doctor();
    expect(errors).toContain('grok.rules: "nope" not found in agent/rules/');
    expect(errors).toContain('grok.mcp: "ghost" not found in agent/mcp/mcp.dev.json');
    expect(errors).toContain('profiles.personal.claude-user.skills: "missing" not found in agent/skills/');
  });

  it('warns when a rule is selected for a tool outside its compatible_tools', () => {
    writeRule('grok-only', 'description: X\ncompatible_tools: [grok]');
    writeAgentSync({ version: 1, claude: { rules: ['grok-only'] } });

    expect(doctor().warnings).toContain(
      'claude.rules: "grok-only" lists compatible_tools [grok], not claude',
    );
  });

  it('warns about unknown keys in .agent-sync.json', () => {
    writeAgentSync({ version: 1, grk: {}, grok: { rule: [] }, profiles: { personal: { codex: {} } } });

    const { warnings } = doctor();
    expect(warnings).toContain('.agent-sync.json: unknown key "grk", ignored by sync-agents');
    expect(warnings).toContain('grok.rule: unknown key, ignored by sync-agents');
    expect(warnings).toContain('profiles.personal.codex: unknown scope, ignored by sync-agents');
  });

  it('checks rule frontmatter and per-tool blocks', () => {
    writeRule('bad', 'globs: 3\nalwaysApply: "yes"\ngrok: [1]\nclaude:\n  alwaysApply: true\n  paths: 4');
    writeAgentSync({ version: 1 });

    const { errors, warnings } = doctor();
    expect(warnings).toContain('agent/rules/bad.md: no description (Grok Build desktop shows it in the rule picker)');
    expect(errors).toContain('agent/rules/bad.md: globs must be a string or a list of strings');
    expect(errors).toContain('agent/rules/bad.md: alwaysApply must be true or false');
    expect(errors).toContain('agent/rules/bad.md: grok must be a block of keys');
    expect(warnings).toContain('agent/rules/bad.md: claude.alwaysApply is not used by sync-agents');
    expect(errors).toContain('agent/rules/bad.md: claude.paths must be a string or a list of strings');
  });

  it('points old Cursor keys and blocks at their Grok names', () => {
    writeRule('old', 'description: X\ncursor:\n  alwaysApply: true');
    writeAgentSync({ version: 1, cursor: {}, 'cursor-user': {} });

    const { errors } = doctor();
    expect(errors).toContain('.agent-sync.json: "cursor" is now "grok" (Cursor became Grok Build)');
    expect(errors).toContain('.agent-sync.json: "cursor-user" is now "grok-user" (Cursor became Grok Build)');
    expect(errors).toContain('agent/rules/old.md: the cursor: block is now grok: (Cursor became Grok Build)');
  });

  it('reports a skill folder without SKILL.md', () => {
    mkdirSync(join(repo, 'agent', 'skills', 'empty'));
    writeAgentSync({ version: 1 });

    expect(doctor().errors).toContain('agent/skills/empty: no SKILL.md');
  });

  it('reports MCP target files that sync could not merge into', () => {
    writeAgentSync({ version: 1 });
    writeFileSync(join(userDir, '.claude.json'), '{ broken');

    expect(doctor().errors.some((e) => e.startsWith('~/.claude.json: not valid JSON'))).toBe(true);
  });

  it('warns when ~/.claude/CLAUDE.md still has the old import block', () => {
    writeAgentSync({ version: 1 });
    mkdirSync(join(userDir, '.claude'));
    writeFileSync(
      join(userDir, '.claude', 'CLAUDE.md'),
      '<!-- sync-agents:begin -->\n@rules/x.mdc\n<!-- sync-agents:end -->\n',
    );

    expect(doctor().warnings[0]).toMatch(/old sync-agents import block/);
  });
});
