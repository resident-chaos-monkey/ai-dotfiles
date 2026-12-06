import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { resolveProfile } from '../src/core/profile.js';
import { runList } from '../src/commands/list.js';

describe('resolveProfile', () => {
  let repo: string;

  beforeEach(() => {
    repo = join(tmpdir(), `profile-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    mkdirSync(repo, { recursive: true });
  });

  function writeEnv(text: string): void {
    writeFileSync(join(repo, '.env'), text);
  }

  it('is unset when neither the environment nor .env sets it', () => {
    expect(resolveProfile(repo, {})).toBeUndefined();
  });

  it('reads the profile from the repo .env', () => {
    writeEnv('# machine profile\nOTHER=1\nDOTFILES_PROFILE=personal\n');
    expect(resolveProfile(repo, {})).toBe('personal');
  });

  it('prefers an exported DOTFILES_PROFILE over .env', () => {
    writeEnv('DOTFILES_PROFILE=personal\n');
    expect(resolveProfile(repo, { DOTFILES_PROFILE: 'work' })).toBe('work');
  });

  it('falls back to .env when the exported value is empty', () => {
    writeEnv('DOTFILES_PROFILE=personal\n');
    expect(resolveProfile(repo, { DOTFILES_PROFILE: '' })).toBe('personal');
  });

  it('reads CRLF line endings and indented lines', () => {
    writeEnv('OTHER=1\r\n  DOTFILES_PROFILE=personal\r\n');
    expect(resolveProfile(repo, {})).toBe('personal');
  });

  it('uses the last assignment and treats an empty value as unset', () => {
    writeEnv('DOTFILES_PROFILE=personal\nDOTFILES_PROFILE=\n');
    expect(resolveProfile(repo, {})).toBeUndefined();
  });

  it('ignores comments and keys that only end in DOTFILES_PROFILE', () => {
    writeEnv('# DOTFILES_PROFILE="personal"\nHOMEBREW_DOTFILES_PROFILE=personal\n');
    expect(resolveProfile(repo, {})).toBeUndefined();
  });

  it.each(['DOTFILES_PROFILE="personal"', 'export DOTFILES_PROFILE=personal', 'DOTFILES_PROFILE = personal'])(
    'rejects %s, naming the file and line',
    (line) => {
      writeEnv(`OTHER=1\n${line}\n`);
      expect(() => resolveProfile(repo, {})).toThrow(`${join(repo, '.env')}:2: write DOTFILES_PROFILE=<name>`);
    },
  );

  it('selects profile items in list when only .env sets the profile', () => {
    mkdirSync(join(repo, 'agent', 'rules'), { recursive: true });
    writeFileSync(join(repo, 'agent', 'rules', 'alpha.md'), '---\ndescription: A\n---\n\nA.\n');
    writeFileSync(
      join(repo, '.agent-sync.json'),
      JSON.stringify({ version: 1, profiles: { personal: { 'claude-user': { rules: ['alpha'] } } } }),
    );
    writeEnv('DOTFILES_PROFILE=personal\n');

    const saved = process.env.DOTFILES_PROFILE;
    delete process.env.DOTFILES_PROFILE;
    try {
      const result = runList({ configRoot: repo });
      expect(result.profile).toBe('personal');
      expect(result.rows.find((r) => r.id === 'alpha')?.scopes['claude-user']).toBe('profile');
    } finally {
      if (saved !== undefined) process.env.DOTFILES_PROFILE = saved;
    }
  });
});
