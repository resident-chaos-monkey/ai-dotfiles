import { describe, it, expect } from 'vitest';
import {
  parseFrontmatter,
  emitFrontmatter,
  wrapWithHeader,
  AUTO_GEN_HEADER,
} from '../src/core/frontmatter.js';

describe('parseFrontmatter', () => {
  it('parses standard YAML frontmatter', () => {
    const content = `---
title: Test Rule
description: A test description
type: rule
---

# Body here
`;
    const { frontmatter, body } = parseFrontmatter(content);
    expect(frontmatter.title).toBe('Test Rule');
    expect(frontmatter.description).toBe('A test description');
    expect(frontmatter.type).toBe('rule');
    expect(body).toContain('# Body here');
  });

  it('returns empty frontmatter for content with no front matter', () => {
    const content = '# Just a heading\nNo frontmatter here.';
    const { frontmatter, body } = parseFrontmatter(content);
    expect(frontmatter).toEqual({});
    expect(body).toBe(content);
  });

  it('handles compatible_tools array', () => {
    const content = `---
compatible_tools:
  - cursor
  - claude
---

body
`;
    const { frontmatter } = parseFrontmatter(content);
    expect(frontmatter.compatible_tools).toEqual(['cursor', 'claude']);
  });
});

describe('emitFrontmatter', () => {
  it('round-trips frontmatter + body', () => {
    const fm = { description: 'test', alwaysApply: true };
    const body = '# Rule body\n\nSome content.';
    const emitted = emitFrontmatter(fm, body);
    const { frontmatter, body: parsedBody } = parseFrontmatter(emitted);
    expect(frontmatter.description).toBe('test');
    expect(frontmatter.alwaysApply).toBe(true);
    expect(parsedBody).toContain('# Rule body');
  });
});

describe('wrapWithHeader', () => {
  it('keeps frontmatter on the first line and puts the header after it', () => {
    const emitted = emitFrontmatter({ description: 'test', alwaysApply: true }, '# Rule body');
    const output = wrapWithHeader(emitted);
    expect(output.startsWith('---\n')).toBe(true);
    const { frontmatter, body } = parseFrontmatter(output);
    expect(frontmatter.alwaysApply).toBe(true);
    expect(body.startsWith(AUTO_GEN_HEADER)).toBe(true);
    expect(body).toContain('# Rule body');
  });

  it('puts the header first when there is no frontmatter', () => {
    const output = wrapWithHeader('# Command body');
    expect(output.startsWith(AUTO_GEN_HEADER)).toBe(true);
    expect(output).toContain('# Command body');
  });
});
