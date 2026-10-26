import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';
import { cursorUserPluginRoot } from '../src/installers/cursor.js';

function makeRepo(base: string): void {
  mkdirSync(join(base, 'agent', 'rules'), { recursive: true });
  mkdirSync(join(base, 'agent', 'commands'), { recursive: true });
  mkdirSync(join(base, 'agent', 'skills'), { recursive: true });
  mkdirSync(join(base, 'agent', 'mcp'), { recursive: true });
  writeFileSync(join(base, 'agent', 'mcp', 'mcp.dev.json'), JSON.stringify({ servers: {} }));
}

function writeRule(repoRoot: string, name: string, extraFrontmatter = ''): void {
  writeFileSync(
    join(repoRoot, 'agent', 'rules', `${name}.md`),
    `---\nname: ${name}\ndescription: Test rule\ntype: rule\n${extraFrontmatter}---\n\n# ${name}\n\nBody.\n`,
  );
}

describe('cursor-user rules install as a machine-wide plugin', () => {
  let tmp: string;
  let userDir: string;

  beforeEach(() => {
    const base = join(tmpdir(), `cursor-user-rules-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    tmp = join(base, 'repo');
    userDir = join(base, 'home');
    mkdirSync(tmp, { recursive: true });
    mkdirSync(userDir, { recursive: true });
    makeRepo(tmp);
  });

  it('writes frontmatter-first rules into the local plugin and drops ~/.cursor/rules', () => {
    writeRule(tmp, 'agent-behavior');
    writeRule(tmp, 'code-conventions', 'globs:\n  - "**/*.py"\n  - "**/*.ts"\n');
    mkdirSync(join(userDir, '.cursor', 'rules'), { recursive: true });
    writeFileSync(join(userDir, '.cursor', 'rules', 'agent-behavior.mdc'), 'stale\n');
    writeFileSync(
      join(userDir, '.cursor', '.sync-agents.json'),
      JSON.stringify({ version: 1, files: ['rules/agent-behavior.mdc'], dirs: [] }),
    );
    writeFileSync(
      join(tmp, '.agent-sync.json'),
      JSON.stringify({
        version: 1,
        cursor: { rules: [], commands: [], skills: [], mcp: [] },
        claude: { rules: [], commands: [], skills: [], mcp: [] },
        'cursor-user': { rules: ['agent-behavior', 'code-conventions'], commands: [], skills: [], mcp: [] },
        'claude-user': { rules: [], commands: [], skills: [], mcp: [] },
      }),
    );

    const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false, userDir });

    expect(result.errors).toEqual([]);
    const pluginDir = cursorUserPluginRoot(userDir);
    const always = readFileSync(join(pluginDir, 'rules', 'agent-behavior.mdc'), 'utf-8');
    expect(always.startsWith('---\n')).toBe(true);
    expect(always).toContain('alwaysApply: true');
    expect(always.indexOf('---')).toBeLessThan(always.indexOf('AUTO-GENERATED'));

    const globs = readFileSync(join(pluginDir, 'rules', 'code-conventions.mdc'), 'utf-8');
    expect(globs.startsWith('---\n')).toBe(true);
    expect(globs).toContain('globs: "**/*.py, **/*.ts"');
    expect(globs).toContain('alwaysApply: false');

    const manifest = JSON.parse(
      readFileSync(join(pluginDir, '.cursor-plugin', 'plugin.json'), 'utf-8'),
    ) as { name: string };
    expect(manifest.name).toBe('sync-agents');
    expect(existsSync(join(userDir, '.cursor', 'rules'))).toBe(false);
  });
});
