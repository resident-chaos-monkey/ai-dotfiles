import { describe, it, expect, beforeEach } from 'vitest';
import { existsSync, lstatSync, mkdirSync, readlinkSync, writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { linkCursorMarketplaceSkills } from '../src/core/link-cursor-skills.js';
import { runSync } from '../src/commands/sync.js';

function homeLayout(base: string): { agents: string; cursor: string } {
  const agents = join(base, '.agents', 'skills');
  const cursor = join(base, '.cursor', 'skills');
  mkdirSync(agents, { recursive: true });
  return { agents, cursor };
}

function skillDir(agents: string, name: string): void {
  mkdirSync(join(agents, name), { recursive: true });
  writeFileSync(join(agents, name, 'SKILL.md'), `# ${name}\n`);
}

describe('linkCursorMarketplaceSkills', () => {
  let base: string;
  let agents: string;
  let cursor: string;

  beforeEach(() => {
    base = join(tmpdir(), `cursor-skill-links-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    ({ agents, cursor } = homeLayout(base));
  });

  it('symlinks a listed skill into the cursor skills folder', () => {
    skillDir(agents, 'simple-english');
    const result = linkCursorMarketplaceSkills({
      listText: 'AminBlg/SimpleEnglish@simple-english\n# comment\n\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: false,
    });

    expect(result.errors).toEqual([]);
    expect(result.created).toEqual(['simple-english']);
    const link = join(cursor, 'simple-english');
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(readlinkSync(link)).toBe('../../.agents/skills/simple-english');
  });

  it('leaves a real directory in place', () => {
    skillDir(agents, 'simple-english');
    mkdirSync(join(cursor, 'simple-english'), { recursive: true });
    writeFileSync(join(cursor, 'simple-english', 'SKILL.md'), 'local\n');

    const result = linkCursorMarketplaceSkills({
      listText: 'AminBlg/SimpleEnglish@simple-english\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: false,
    });

    expect(result.created).toEqual([]);
    expect(result.errors).toEqual([`${join(cursor, 'simple-english')} exists and is not a symlink`]);
    expect(existsSync(join(cursor, 'simple-english', 'SKILL.md'))).toBe(true);
  });

  it('skips a listed skill that is not installed yet', () => {
    const result = linkCursorMarketplaceSkills({
      listText: 'AminBlg/SimpleEnglish@simple-english\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: false,
    });
    expect(result.created).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(existsSync(cursor)).toBe(false);
  });

  it('removes a cursor symlink that is no longer in the list', () => {
    skillDir(agents, 'simple-english');
    skillDir(agents, 'old-skill');
    linkCursorMarketplaceSkills({
      listText: 'a/b@simple-english\na/b@old-skill\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: false,
    });

    const result = linkCursorMarketplaceSkills({
      listText: 'a/b@simple-english\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: false,
    });

    expect(result.removed).toEqual(['old-skill']);
    expect(existsSync(join(cursor, 'old-skill'))).toBe(false);
    expect(existsSync(join(agents, 'old-skill'))).toBe(true);
    expect(result.unchanged).toEqual(['simple-english']);
  });

  it('does not write during a dry run', () => {
    skillDir(agents, 'simple-english');
    const result = linkCursorMarketplaceSkills({
      listText: 'a/b@simple-english\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: true,
    });
    expect(result.created).toEqual(['simple-english']);
    expect(existsSync(join(cursor, 'simple-english'))).toBe(false);
  });

  it('rejects a line that is not owner/repo@skill', () => {
    const result = linkCursorMarketplaceSkills({
      listText: 'not-a-skill\n',
      agentsSkillsDir: agents,
      cursorSkillsDir: cursor,
      dryRun: false,
    });
    expect(result.errors).toEqual(['npx-skills.txt: expected owner/repo@skill, got "not-a-skill"']);
  });
});

describe('runSync links marketplace skills on the personal profile', () => {
  let tmp: string;
  let userDir: string;

  beforeEach(() => {
    const base = join(tmpdir(), `sync-cursor-skills-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    tmp = join(base, 'repo');
    userDir = join(base, 'home');
    mkdirSync(join(tmp, 'agent', 'rules'), { recursive: true });
    mkdirSync(join(tmp, 'agent', 'commands'), { recursive: true });
    mkdirSync(join(tmp, 'agent', 'skills'), { recursive: true });
    mkdirSync(join(tmp, 'agent', 'mcp'), { recursive: true });
    writeFileSync(join(tmp, 'agent', 'mcp', 'mcp.dev.json'), JSON.stringify({ servers: {} }));
    writeFileSync(
      join(tmp, '.agent-sync.json'),
      JSON.stringify({
        version: 1,
        cursor: { rules: [], commands: [], skills: [], mcp: [] },
        claude: { rules: [], commands: [], skills: [], mcp: [] },
        'cursor-user': { rules: [], commands: [], skills: [], mcp: [] },
        'claude-user': { rules: [], commands: [], skills: [], mcp: [] },
      }),
    );
    writeFileSync(join(tmp, 'npx-skills.txt'), 'AminBlg/SimpleEnglish@simple-english\n');
    mkdirSync(join(userDir, '.agents', 'skills', 'simple-english'), { recursive: true });
    writeFileSync(join(userDir, '.agents', 'skills', 'simple-english', 'SKILL.md'), '# simple-english\n');
  });

  it('creates the symlink and a later sync keeps it', () => {
    const first = runSync({
      configRoot: tmp,
      workspaceRoot: tmp,
      check: false,
      userDir,
      profile: 'personal',
    });
    const link = join(userDir, '.cursor', 'skills', 'simple-english');
    expect(first.errors).toEqual([]);
    expect(first.created).toContain('~/.cursor/skills/simple-english');
    expect(lstatSync(link).isSymbolicLink()).toBe(true);

    const second = runSync({
      configRoot: tmp,
      workspaceRoot: tmp,
      check: false,
      userDir,
      profile: 'personal',
    });
    expect(second.removed).not.toContain('~/.cursor/skills/simple-english');
    expect(second.unchanged).toContain('~/.cursor/skills/simple-english');
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
  });

  it('reports the missing link in check mode without writing it', () => {
    const result = runSync({
      configRoot: tmp,
      workspaceRoot: tmp,
      check: true,
      userDir,
      profile: 'personal',
    });
    expect(result.created).toContain('~/.cursor/skills/simple-english');
    expect(existsSync(join(userDir, '.cursor', 'skills', 'simple-english'))).toBe(false);
  });

  it('does nothing when the profile is not personal', () => {
    const result = runSync({
      configRoot: tmp,
      workspaceRoot: tmp,
      check: false,
      userDir,
      profile: '',
    });
    expect(result.created).not.toContain('~/.cursor/skills/simple-english');
    expect(existsSync(join(userDir, '.cursor', 'skills', 'simple-english'))).toBe(false);
  });
});
