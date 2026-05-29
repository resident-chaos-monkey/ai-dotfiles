import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { scanRules, scanCommands, scanSkills } from '../src/core/catalog.js';
function makeAgentDir(base) {
    const agentDir = join(base, 'agent');
    mkdirSync(join(agentDir, 'rules'), { recursive: true });
    mkdirSync(join(agentDir, 'commands'), { recursive: true });
    mkdirSync(join(agentDir, 'skills'), { recursive: true });
    return agentDir;
}
describe('catalog scan', () => {
    let tmp;
    beforeEach(() => {
        tmp = join(tmpdir(), `catalog-test-${Date.now()}`);
        mkdirSync(tmp, { recursive: true });
    });
    it('scanRules returns items for each .md file', () => {
        const agentDir = makeAgentDir(tmp);
        writeFileSync(join(agentDir, 'rules', 'my-rule.md'), `---\ndescription: My rule\ncompatible_tools:\n  - cursor\n---\n\n# Content\n`);
        const rules = scanRules(agentDir);
        expect(rules).toHaveLength(1);
        expect(rules[0].id).toBe('my-rule');
        expect(rules[0].type).toBe('rule');
        expect(rules[0].description).toBe('My rule');
        expect(rules[0].compatibleTools).toContain('cursor');
    });
    it('scanCommands returns items from commands/', () => {
        const agentDir = makeAgentDir(tmp);
        writeFileSync(join(agentDir, 'commands', 'do-thing.md'), `---\ndescription: Do a thing\n---\n\nBody here.\n`);
        const commands = scanCommands(agentDir);
        expect(commands).toHaveLength(1);
        expect(commands[0].id).toBe('do-thing');
        expect(commands[0].type).toBe('command');
    });
    it('scanSkills returns skill dirs with SKILL.md metadata', () => {
        const agentDir = makeAgentDir(tmp);
        const skillDir = join(agentDir, 'skills', 'my-skill');
        mkdirSync(skillDir, { recursive: true });
        writeFileSync(join(skillDir, 'SKILL.md'), `---\ndescription: My skill\ncompatible_tools:\n  - claude\n---\n\n# My Skill\n`);
        const skills = scanSkills(agentDir);
        expect(skills).toHaveLength(1);
        expect(skills[0].id).toBe('my-skill');
        expect(skills[0].type).toBe('skill');
        expect(skills[0].compatibleTools).toContain('claude');
    });
    it('returns empty arrays for missing directories', () => {
        const agentDir = makeAgentDir(tmp);
        // Remove rules dir
        rmSync(join(agentDir, 'rules'), { recursive: true });
        expect(scanRules(agentDir)).toEqual([]);
    });
    it('scanSkills tolerates skill dir without SKILL.md', () => {
        const agentDir = makeAgentDir(tmp);
        mkdirSync(join(agentDir, 'skills', 'empty-skill'), { recursive: true });
        const skills = scanSkills(agentDir);
        expect(skills).toHaveLength(1);
        expect(skills[0].id).toBe('empty-skill');
        expect(skills[0].compatibleTools).toEqual([]);
    });
});
//# sourceMappingURL=catalog.test.js.map