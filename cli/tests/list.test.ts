import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runList, formatList } from '../src/commands/list.js';

describe('runList', () => {
  let repo: string;

  beforeEach(() => {
    repo = join(tmpdir(), `list-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    for (const dir of ['rules', 'commands', 'skills', 'mcp']) {
      mkdirSync(join(repo, 'agent', dir), { recursive: true });
    }
    writeFileSync(join(repo, 'agent', 'rules', 'alpha.md'), '---\ndescription: A\n---\n\nA.\n');
    writeFileSync(join(repo, 'agent', 'rules', 'beta.md'), '---\ndescription: B\n---\n\nB.\n');
    writeFileSync(
      join(repo, 'agent', 'mcp', 'mcp.dev.json'),
      JSON.stringify({ servers: { docs: { command: 'x' } } }),
    );
  });

  function writeAgentSync(state: object): void {
    writeFileSync(join(repo, '.agent-sync.json'), JSON.stringify(state));
  }

  it('marks base selections, profile-only selections, and unselected items', () => {
    writeAgentSync({
      version: 1,
      'cursor-user': { rules: ['alpha'] },
      'claude-user': { rules: [] },
      profiles: { personal: { 'claude-user': { rules: ['alpha'] } } },
    });

    const { rows } = runList({ configRoot: repo, profile: 'personal' });
    const alpha = rows.find((r) => r.id === 'alpha')!;
    expect(alpha.scopes).toEqual({
      cursor: null,
      'cursor-user': 'base',
      claude: null,
      'claude-user': 'profile',
    });
    expect(rows.find((r) => r.id === 'beta')!.scopes['cursor-user']).toBeNull();
  });

  it('ignores profile items when that profile is not active', () => {
    writeAgentSync({ version: 1, profiles: { personal: { 'claude-user': { rules: ['alpha'] } } } });

    const { rows } = runList({ configRoot: repo, profile: 'work' });
    expect(rows.find((r) => r.id === 'alpha')!.scopes['claude-user']).toBeNull();
  });

  it('expands mcp "*" to each server in mcp.dev.json', () => {
    writeAgentSync({ version: 1, cursor: { mcp: ['*'] } });

    const { rows } = runList({ configRoot: repo });
    expect(rows.find((r) => r.kind === 'mcp')).toMatchObject({ id: 'docs', exists: true });
    expect(rows.find((r) => r.kind === 'mcp')!.scopes.cursor).toBe('base');
  });

  it('includes selected ids that agent/ does not have', () => {
    writeAgentSync({ version: 1, claude: { rules: ['ghost'] } });

    const { rows } = runList({ configRoot: repo });
    expect(rows.find((r) => r.id === 'ghost')).toMatchObject({ kind: 'rules', exists: false });
  });

  it('reports a missing .agent-sync.json', () => {
    expect(runList({ configRoot: repo }).error).toBe('No .agent-sync.json found.');
  });

  it('formats an aligned table with the profile legend', () => {
    writeAgentSync({
      version: 1,
      cursor: { rules: ['alpha'] },
      profiles: { personal: { claude: { rules: ['ghost'] } } },
    });

    const out = formatList(runList({ configRoot: repo, profile: 'personal' }));
    expect(out).toBe(
      [
        'Profile: personal (P = added by this profile only)',
        '',
        'TYPE   ITEM                   CURSOR  CURSOR-USER  CLAUDE  CLAUDE-USER',
        'rules  alpha                  ✓       ·            ·       ·',
        'rules  beta                   ·       ·            ·       ·',
        'rules  ghost (not in agent/)  ·       ·            P       ·',
        'mcp    docs                   ·       ·            ·       ·',
      ].join('\n'),
    );
  });
});
