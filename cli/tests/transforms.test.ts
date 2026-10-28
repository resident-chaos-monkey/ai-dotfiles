import { describe, it, expect } from 'vitest';
import { transformFrontmatterForRule } from '../src/installers/cursor.js';
import {
  transformFrontmatterForCommand,
  transformFrontmatterForRule as transformFrontmatterForClaudeRule,
} from '../src/installers/claude.js';

describe('cursor transformFrontmatterForRule', () => {
  it('keeps description and sets alwaysApply true when no globs', () => {
    const fm = {
      title: 'My Rule',
      name: 'my-rule',
      type: 'rule',
      compatible_tools: ['cursor', 'claude'],
      description: 'A useful rule',
    };
    const out = transformFrontmatterForRule(fm);
    expect(out.description).toBe('A useful rule');
    expect(out.alwaysApply).toBe(true);
    expect(out.title).toBeUndefined();
    expect(out.name).toBeUndefined();
    expect(out.type).toBeUndefined();
    expect(out.compatible_tools).toBeUndefined();
  });

  it('keeps globs and sets alwaysApply false when globs present', () => {
    const fm = {
      description: 'A glob rule',
      globs: 'src/**/*.ts',
    };
    const out = transformFrontmatterForRule(fm);
    expect(out.globs).toBe('src/**/*.ts');
    expect(out.alwaysApply).toBe(false);
  });

  it('joins a glob list into one comma-separated pattern', () => {
    const fm = {
      description: 'A glob rule',
      globs: ['**/*.py', '**/*.ts', '  ', 1],
    };
    const out = transformFrontmatterForRule(fm);
    expect(out.globs).toBe('**/*.py, **/*.ts');
    expect(out.alwaysApply).toBe(false);
  });

  it('lets a cursor: block override the shared keys', () => {
    const fm = {
      description: 'Shared',
      globs: ['**/*.ts'],
      cursor: { alwaysApply: true, globs: [], description: 'Cursor only' },
    };
    const out = transformFrontmatterForRule(fm);
    expect(out).toEqual({ description: 'Cursor only', alwaysApply: true });
  });

  it('ignores a claude: block', () => {
    const fm = { globs: '**/*.ts', claude: { globs: [] } };
    const out = transformFrontmatterForRule(fm);
    expect(out.globs).toBe('**/*.ts');
    expect(out.claude).toBeUndefined();
  });

  it('handles missing description gracefully', () => {
    const fm = { name: 'x', type: 'rule' };
    const out = transformFrontmatterForRule(fm);
    expect(out.description).toBeUndefined();
    expect(out.alwaysApply).toBe(true);
  });
});

describe('claude transformFrontmatterForCommand', () => {
  it('keeps only description', () => {
    const fm = {
      title: 'My Command',
      name: 'my-command',
      type: 'command',
      compatible_tools: ['cursor', 'claude'],
      description: 'Run this command',
      globs: '*.ts',
    };
    const out = transformFrontmatterForCommand(fm);
    expect(out.description).toBe('Run this command');
    expect(Object.keys(out)).toEqual(['description']);
  });

  it('returns empty object when no description', () => {
    const fm = { name: 'x', type: 'command' };
    const out = transformFrontmatterForCommand(fm);
    expect(Object.keys(out)).toHaveLength(0);
  });
});

describe('claude transformFrontmatterForRule', () => {
  it('returns no frontmatter for a rule without globs', () => {
    const out = transformFrontmatterForClaudeRule({ description: 'Always on', alwaysApply: true });
    expect(out).toEqual({});
  });

  it('turns globs into a paths list', () => {
    const out = transformFrontmatterForClaudeRule({ globs: '**/*.ts, **/*.py' });
    expect(out).toEqual({ paths: ['**/*.ts', '**/*.py'] });
  });

  it('lets a claude: block override the shared globs', () => {
    const fm = { globs: ['**/*.ts'], claude: { paths: ['src/**'] }, cursor: { globs: [] } };
    expect(transformFrontmatterForClaudeRule(fm)).toEqual({ paths: ['src/**'] });
  });

  it('an empty claude.globs makes the rule always load', () => {
    const fm = { globs: ['**/*.ts'], claude: { globs: [] } };
    expect(transformFrontmatterForClaudeRule(fm)).toEqual({});
  });
});
