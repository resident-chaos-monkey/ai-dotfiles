import { describe, it, expect } from 'vitest';
import { parseFrontmatter, emitFrontmatter } from '../src/core/frontmatter.js';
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
//# sourceMappingURL=frontmatter.test.js.map