import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { runSync } from '../src/commands/sync.js';
function makeRepo(base) {
    mkdirSync(join(base, 'agent', 'rules'), { recursive: true });
    mkdirSync(join(base, 'agent', 'commands'), { recursive: true });
    mkdirSync(join(base, 'agent', 'mcp'), { recursive: true });
    mkdirSync(join(base, 'agent', 'skills'), { recursive: true });
    writeFileSync(join(base, 'agent', 'mcp', 'mcp.dev.json'), JSON.stringify({ servers: {} }));
    return base;
}
function writeRule(repoRoot, name, body = `# ${name}\n\nRule body.\n`) {
    writeFileSync(join(repoRoot, 'agent', 'rules', `${name}.md`), `---\nname: ${name}\ndescription: Test rule\ntype: rule\ncompatible_tools:\n  - cursor\n---\n\n${body}`);
}
function writeAgentSync(repoRoot, state) {
    writeFileSync(join(repoRoot, '.agent-sync.json'), JSON.stringify(state, null, 2));
}
describe('sync claude.rules → .claude/CLAUDE.md', () => {
    let tmp;
    beforeEach(() => {
        tmp = join(tmpdir(), `sync-test-${Date.now()}`);
        mkdirSync(tmp, { recursive: true });
        makeRepo(tmp);
    });
    it('writes rules body to .claude/CLAUDE.md', () => {
        writeRule(tmp, 'my-rule', 'Do the thing.\n');
        writeAgentSync(tmp, {
            version: 1,
            cursor: { rules: [], commands: [], skills: [], mcp: [] },
            claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
        });
        const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
        expect(result.errors).toEqual([]);
        const target = join(tmp, '.claude', 'CLAUDE.md');
        expect(existsSync(target)).toBe(true);
        const content = readFileSync(target, 'utf-8');
        expect(content).toContain('Do the thing.');
        // frontmatter stripped — key should not appear
        expect(content).not.toContain('compatible_tools');
    });
    it('concatenates multiple rules separated by ---', () => {
        writeRule(tmp, 'rule-a', 'Body A.\n');
        writeRule(tmp, 'rule-b', 'Body B.\n');
        writeAgentSync(tmp, {
            version: 1,
            cursor: { rules: [], commands: [], skills: [], mcp: [] },
            claude: { rules: ['rule-a', 'rule-b'], commands: [], skills: [], mcp: [] },
        });
        runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
        const content = readFileSync(join(tmp, '.claude', 'CLAUDE.md'), 'utf-8');
        expect(content).toContain('Body A.');
        expect(content).toContain('Body B.');
        expect(content).toContain('---');
    });
    it('reports error for missing rule id', () => {
        writeAgentSync(tmp, {
            version: 1,
            cursor: { rules: [], commands: [], skills: [], mcp: [] },
            claude: { rules: ['missing-rule'], commands: [], skills: [], mcp: [] },
        });
        const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
        expect(result.errors).toContain('.claude.rules: "missing-rule" not found in agent/rules/');
    });
    it('check mode detects missing .claude/CLAUDE.md', () => {
        writeRule(tmp, 'my-rule');
        writeAgentSync(tmp, {
            version: 1,
            cursor: { rules: [], commands: [], skills: [], mcp: [] },
            claude: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
        });
        const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: true });
        expect(result.created).toContain('.claude/CLAUDE.md');
        expect(existsSync(join(tmp, '.claude', 'CLAUDE.md'))).toBe(false);
    });
    it('cursor rules still write to .cursor/rules/ and not .claude/CLAUDE.md', () => {
        writeRule(tmp, 'my-rule');
        writeAgentSync(tmp, {
            version: 1,
            cursor: { rules: ['my-rule'], commands: [], skills: [], mcp: [] },
            claude: { rules: [], commands: [], skills: [], mcp: [] },
        });
        const result = runSync({ configRoot: tmp, workspaceRoot: tmp, check: false });
        expect(result.errors).toEqual([]);
        expect(existsSync(join(tmp, '.cursor', 'rules', 'my-rule.mdc'))).toBe(true);
        expect(existsSync(join(tmp, '.claude', 'CLAUDE.md'))).toBe(false);
    });
});
//# sourceMappingURL=sync-claude-rules.test.js.map