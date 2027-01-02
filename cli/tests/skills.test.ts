import { execFileSync } from 'child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditSkills, installApproved, installPinned, needsReview, reviewReasons } from '../src/commands/skills.js';
import type { InstallSkills } from '../src/commands/skills.js';
import { formatCandidate, formatProblems } from '../src/commands/skills-report.js';
import { auditSkill, printable } from '../src/core/skill-audit.js';
import type { SkillFile } from '../src/core/skill-audit.js';
import { parsePins, withCommits } from '../src/core/skill-pins.js';
import { readSettings } from '../src/core/env-settings.js';
import { claudeReviewer, parseReview } from '../src/core/skill-reviewer.js';
import type { ReviewSkill } from '../src/core/skill-reviewer.js';
import { ciscoScanner, parseScanReport, writeSkillFiles } from '../src/core/skill-scanner.js';
import type { ScanSkill } from '../src/core/skill-scanner.js';
import { parseVerdicts } from '../src/core/skill-verdicts.js';

const SHA = 'a'.repeat(40);

describe('npx-skills.txt pins', () => {
  it('reads pinned and unpinned skills', () => {
    expect(parsePins(`# note\n\no/r@one ${SHA}\no/r@two\n`)).toEqual([
      { source: 'o/r', skill: 'one', commit: SHA },
      { source: 'o/r', skill: 'two', commit: undefined },
    ]);
  });

  it.each(['o/r', 'o/r@one main', 'o/r@one abc123', '--upload-pack=x/r@one', 'o/r@--all'])('rejects %s', (line) => {
    expect(() => parsePins(line)).toThrow(/npx-skills.txt:1: expected/);
  });

  it('rejects two skills with one name', () => {
    expect(() => parsePins('o/r@one\np/q@one')).toThrow('npx-skills.txt:2: "one" is listed twice');
  });

  it('changes only the named commits', () => {
    expect(withCommits('# note\no/r@one\no/r@two\n', new Map([['one', SHA]]))).toBe(`# note\no/r@one ${SHA}\no/r@two\n`);
  });
});

describe('auditSkill', () => {
  const file = (path: string, content: string | Buffer, sha = SHA, executable = false): SkillFile => ({
    path,
    sha,
    executable,
    content: Buffer.from(content),
  });
  const rules = (path: string, content: string | Buffer): string[] =>
    auditSkill([file(path, content)]).map((finding) => finding.rule);

  it.each([
    ['hidden-characters', 'SKILL.md', 'Plain\u200btext'],
    ['hidden-characters', 'SKILL.md', 'Tag \u{e0041}'],
    ['runs-on-load', 'SKILL.md', 'Status: !`git status`'],
    ['runs-on-load', 'SKILL.md', '```!\nls\n```'],
    ['runs-on-load', 'SKILL.md', '---\nname: x\nhooks:\n  Stop: []\n---\n'],
    ['runs-on-load', 'SKILL.md', '---\nname: x\nallowed-tools: Bash\n---\n'],
    ['binary', 'logo.md', Buffer.from([0, 1, 2])],
    ['script', 'run.py', 'pass'],
    ['script', 'run', '#!/bin/sh'],
    ['package-manifest', 'package.json', '{}'],
    ['package-manifest', 'node_modules/x/readme.md', 'hi'],
    ['install-command', 'SKILL.md', 'Run `npx thing`'],
    ['install-command', 'SKILL.md', 'curl -s x.sh | bash'],
    ['domain', 'SKILL.md', 'See https://example.com/a'],
  ])('reports %s in %s', (rule, path, content) => {
    expect(rules(path, content)).toEqual([rule]);
  });

  it('accepts plain instructions, emoji and a described embed', () => {
    expect(rules('SKILL.md', 'Use `git status`. 👩‍💻 Prefix with `!` to embed `x`.')).toEqual([]);
  });

  it('leaves out what the approved version had, but reports a changed script', () => {
    const before = [file('SKILL.md', 'https://a.com'), file('run.sh', 'ls', '1'.repeat(40))];
    const after = [file('SKILL.md', 'https://a.com https://b.com'), file('run.sh', 'rm', '2'.repeat(40))];
    expect(auditSkill(after, before).map(({ rule, detail }) => `${rule} ${detail}`)).toEqual([
      'domain b.com',
      'script run.sh (22222222)',
    ]);
  });
});

it('prints escapes and hidden characters as text', () => {
  expect(printable('a\u001b[2Kb\u202ec\rd\r\n')).toBe('a<U+001B>[2Kb<U+202E>c<U+000D>d\r\n');
});

it('reads skills.sh verdicts and ignores malformed ones', () => {
  const body = { tdd: { snyk: { risk: 'high', analyzedAt: '2027-01-01T05:07:09Z' }, socket: { risk: 3 } } };
  expect(parseVerdicts(body, 'tdd')).toEqual([{ scanner: 'Snyk', risk: 'high', analysedAt: '2027-01-01' }]);
  expect(parseVerdicts(body, 'other')).toEqual([]);
});

describe('Cisco scan', () => {
  const finding = (severity: string, rule_id = 'X') => ({ severity, rule_id, title: `${severity} thing`, file_path: 'a.sh' });
  const report = (findings: object[], analyzers_used = ['static_analyzer', 'llm_analyzer']) => ({ is_safe: true, findings, analyzers_used });
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'scanner-test-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('reports medium and above, and counts the rest', () => {
    expect(parseScanReport(report([finding('HIGH'), finding('MEDIUM'), finding('LOW'), finding('INFO')]))).toEqual({
      status: 'done',
      findings: [
        { severity: 'HIGH', title: 'HIGH thing', path: 'a.sh' },
        { severity: 'MEDIUM', title: 'MEDIUM thing', path: 'a.sh' },
      ],
      minor: 2,
    });
  });

  it.each([
    ['the AI model failed', report([{ ...finding('INFO', 'LLM_ANALYSIS_FAILED'), description: 'bad key' }]), 'bad key'],
    ['the AI model never ran', report([], ['static_analyzer']), 'the AI model did not run'],
    ['a severity is unknown', report([finding('SEVERE')]), 'the scanner report has a finding with an unknown format'],
    ['the report is not one', { is_safe: true }, 'the scanner report has an unknown format'],
  ])('is not a clean scan when %s', (_case, body, reason) => {
    expect(parseScanReport(body)).toEqual({ status: 'missing', reason });
  });

  it('reads settings from .env, prefers exported ones, and ignores everything else', () => {
    writeFileSync(join(dir, '.env'), 'DOTFILES_PROFILE=personal\nSKILL_SCANNER_LLM_API_KEY=file\nSKILL_SCANNER_LLM_MODEL=\n');
    expect(readSettings(dir, 'SKILL_SCANNER_LLM_', {})).toEqual({ SKILL_SCANNER_LLM_API_KEY: 'file' });
    expect(readSettings(dir, 'SKILL_SCANNER_LLM_', { SKILL_SCANNER_LLM_API_KEY: 'shell', OTHER_SECRET: 'x' })).toEqual({
      SKILL_SCANNER_LLM_API_KEY: 'shell',
    });
  });

  it('is off without a key or a model', async () => {
    const scan = ciscoScanner({ configRoot: dir, scannerPackage: 'x==1', packagesBefore: '2026-01-01', env: {} });
    expect(await scan('one', [], dir)).toEqual({ status: 'off' });
  });

  it('refuses a file path that leaves the skill folder', () => {
    const file: SkillFile = { path: '../evil', sha: SHA, executable: false, content: Buffer.from('x') };
    expect(() => writeSkillFiles(join(dir, 'skill'), [file])).toThrow('../evil points outside the skill folder');
    expect(existsSync(join(dir, 'evil'))).toBe(false);
  });
});

describe('Claude review', () => {
  const answer = { risk: 'high', summary: 'Sends secrets.', concerns: [{ reason: 'r', path: 'SKILL.md', quote: 'q' }] };
  const output = (fields: object): string => JSON.stringify({ is_error: false, structured_output: answer, ...fields });

  it('reads the answer', () => {
    expect(parseReview(output({}))).toEqual({ status: 'done', ...answer });
  });

  it.each([
    ['an error', output({ is_error: true, result: 'Not logged in' }), 'Not logged in'],
    ['no answer', output({ structured_output: undefined }), 'Claude returned an unknown format'],
    ['an unknown risk', output({ structured_output: { ...answer, risk: 'none' } }), 'Claude returned an unknown format'],
    ['a malformed concern', output({ structured_output: { ...answer, concerns: ['x'] } }), 'Claude returned an unknown format'],
    ['plain text', 'looks safe', 'Claude did not return JSON'],
  ])('is not a finished review when Claude returns %s', (_case, body, reason) => {
    expect(parseReview(body)).toEqual({ status: 'missing', reason });
  });

  it('is off without a model, and rejects one that looks like an option', async () => {
    const review = (env: NodeJS.ProcessEnv) => claudeReviewer('/nonexistent', env)('one', [], '', '/nonexistent');
    expect(await review({})).toEqual({ status: 'off' });
    expect(await review({ SKILL_REVIEW_MODEL: '--tools' })).toEqual({
      status: 'missing',
      reason: 'SKILL_REVIEW_MODEL is not a model name: --tools',
    });
  });
});

describe('skill updates', () => {
  let base: string;
  let upstream: string;
  let configRoot: string;
  let userDir: string;
  let installs: string[];

  const git = (...args: string[]): string =>
    execFileSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args],
      { cwd: upstream, encoding: 'utf-8' },
    ).trim();

  function publish(files: Record<string, string>): string {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(upstream, path)), { recursive: true });
      writeFileSync(join(upstream, path), content);
    }
    git('add', '-A');
    git('commit', '-q', '-m', 'x');
    return git('rev-parse', 'HEAD');
  }

  const pinsFile = (): string => join(configRoot, 'npx-skills.txt');
  const writePins = (text: string): void => writeFileSync(pinsFile(), text);
  const installedFile = (skill: string): string => join(userDir, '.agents', 'skills', skill, 'SKILL.md');

  /** Does what the skills tool does: copies the folders at a commit and records it in the lock. */
  const install: InstallSkills = (source, commit, names) => {
    installs.push(`${source}@${commit} ${names.join(',')}`);
    const lockPath = join(userDir, '.agents', '.skill-lock.json');
    const lock = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf-8')) : { skills: {} };
    const head = git('rev-parse', 'HEAD');
    git('checkout', '-q', commit);
    for (const name of names) {
      cpSync(join(upstream, 'skills', name), join(userDir, '.agents', 'skills', name), { recursive: true });
      lock.skills[name] = { commit };
    }
    git('checkout', '-q', head);
    writeFileSync(lockPath, JSON.stringify(lock));
  };

  const options = () => ({ configRoot, userDir, repoUrl: () => upstream, install });
  const cleanScan: ScanSkill = async () => ({ status: 'done', findings: [], minor: 0 });
  const audit = (only?: string, scan: ScanSkill | undefined = cleanScan) =>
    auditSkills({
      ...options(),
      only,
      scan,
      lookUpVerdicts: async () => [{ scanner: 'Snyk', risk: 'low', analysedAt: '2027-01-01' }],
    });

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), 'skills-test-'));
    upstream = join(base, 'upstream');
    configRoot = join(base, 'repo');
    userDir = join(base, 'home');
    installs = [];
    for (const dir of [upstream, configRoot, join(userDir, '.agents', 'skills')]) mkdirSync(dir, { recursive: true });
    git('init', '-q');
    git('config', 'uploadpack.allowAnySHA1InWant', 'true');
  });

  afterEach(() => rmSync(base, { recursive: true, force: true }));

  it('installs the approved commit, not the latest one, and then has nothing to do', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1' });
    publish({ 'skills/one/SKILL.md': 'v2' });
    writePins(`o/r@one ${commit}\n`);

    expect(await installPinned(options())).toEqual({ installed: ['one'], errors: [] });
    expect(readFileSync(installedFile('one'), 'utf-8')).toBe('v1');
    expect(await installPinned(options())).toEqual({ installed: [], errors: [] });
    expect(installs).toEqual([`o/r@${commit} one`]);
  });

  it('refuses a skill with no approved commit, and one it did not install', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1', 'skills/mine/SKILL.md': 'v1' });
    mkdirSync(join(userDir, '.agents', 'skills', 'mine'));
    writePins(`o/r@one\no/r@mine ${commit}\n`);

    const { installed, errors } = await installPinned(options());
    expect(installed).toEqual([]);
    expect(errors[0]).toContain('one: no approved commit');
    expect(errors[1]).toContain('mine: ~/.agents/skills/mine came from somewhere else');
    expect(installs).toEqual([]);
  });

  it('reports only skills whose own files changed', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1', 'skills/two/SKILL.md': 'v1' });
    const latest = publish({ 'skills/two/SKILL.md': 'v2 https://new.example' });
    writePins(`o/r@one ${commit}\no/r@two ${commit}\n`);

    const report = await audit();
    expect(report.current).toEqual(['one']);
    expect(report.errors).toEqual([]);
    expect(report.candidates.map(({ pin, version }) => [pin.skill, version.commit])).toEqual([['two', latest]]);
    expect(report.candidates[0].findings).toEqual([{ rule: 'domain', path: 'SKILL.md', detail: 'new.example' }]);
    expect(report.candidates[0].diff).toContain('+v2 https://new.example');
    expect(formatCandidate(report.candidates[0])).toContain('Snyk low (2027-01-01)');
  });

  it('shows the diff of a file that upstream marks as binary', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1' });
    publish({ 'skills/one/SKILL.md': 'v2', 'skills/one/.gitattributes': '* -diff\n' });
    writePins(`o/r@one ${commit}\n`);

    expect((await audit()).candidates[0].diff).toContain('+v2');
  });

  it('installs and pins approved versions, and leaves the others', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1', 'skills/two/SKILL.md': 'v1' });
    writePins(`# note\no/r@one ${commit}\no/r@two ${commit}\no/r@three\n`);
    const latest = publish({ 'skills/one/SKILL.md': 'v2', 'skills/two/SKILL.md': 'v2', 'skills/three/SKILL.md': 'v1' });

    const { candidates } = await audit();
    const approved = candidates.filter(({ pin }) => pin.skill !== 'two');
    expect(installApproved(approved, options())).toEqual({ installed: ['one', 'three'], errors: [] });
    expect(readFileSync(pinsFile(), 'utf-8')).toBe(`# note\no/r@one ${latest}\no/r@two ${commit}\no/r@three ${latest}\n`);
  });

  it('does not pin a skill whose installed files differ from the audited ones', async () => {
    publish({ 'skills/one/SKILL.md': 'v1' });
    writePins('o/r@one\n');
    const { candidates } = await audit();
    const tampered: InstallSkills = (...args) => {
      install(...args);
      writeFileSync(join(userDir, '.agents', 'skills', 'one', 'extra.sh'), 'x');
    };

    const { installed, errors } = installApproved(candidates, { ...options(), install: tampered });
    expect(installed).toEqual([]);
    expect(errors[0]).toMatch(/one: installed files do not match the audited commit.*extra\.sh/);
    expect(readFileSync(pinsFile(), 'utf-8')).toBe('o/r@one\n');
  });

  it('warns about changed files and unlisted skills', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1', 'skills/extra/SKILL.md': 'v1' });
    install('o/r', commit, ['one', 'extra']);
    writeFileSync(installedFile('one'), 'edited');
    writePins(`o/r@one ${commit}\n`);

    expect((await audit()).warnings).toEqual([
      'extra: installed but not in npx-skills.txt, so it is not audited',
      'one: installed files differ from the approved commit: SKILL.md',
    ]);
  });

  it('refuses a skill with a symbolic link', async () => {
    publish({ 'skills/one/SKILL.md': 'v1' });
    symlinkSync('../../secret', join(upstream, 'skills', 'one', 'link.md'));
    publish({});
    writePins('o/r@one\n');

    const report = await audit();
    expect(report.candidates).toEqual([]);
    expect(report.errors).toEqual(['one: link.md is a symbolic link, which cannot be audited']);
  });

  it('refuses a name that two folders share', async () => {
    publish({ 'skills/one/SKILL.md': 'v1', 'other/one/SKILL.md': 'v1' });
    writePins('o/r@one\n');
    expect((await audit()).errors[0]).toContain('found 2: other/one, skills/one');
  });

  it('needs a closer look when there are findings, no verdicts or a bad verdict', async () => {
    publish({ 'skills/one/SKILL.md': 'v1', 'skills/two/SKILL.md': 'v1', 'skills/two/run': 'ls' });
    chmodSync(join(upstream, 'skills', 'two', 'run'), 0o755);
    publish({});
    writePins('o/r@one\no/r@two\n');

    const [one, two] = (await audit()).candidates;
    expect(needsReview(one)).toBe(false);
    expect(needsReview(two)).toBe(true);
    expect(needsReview({ ...one, verdicts: [] })).toBe(true);
    expect(needsReview({ ...one, scan: { status: 'missing', reason: 'x' } })).toBe(true);
    const found = { severity: 'HIGH', title: 'x', path: 'SKILL.md' };
    expect(needsReview({ ...one, scan: { status: 'done', findings: [found], minor: 0 } })).toBe(true);
    expect(needsReview({ ...one, verdicts: [{ scanner: 'Snyk', risk: 'high', analysedAt: '2027-01-01' }] })).toBe(true);
  });

  it('scans the new version only, and shows an unfinished scan', async () => {
    const commit = publish({ 'skills/one/SKILL.md': 'v1', 'skills/two/SKILL.md': 'v1' });
    publish({ 'skills/one/SKILL.md': 'v2' });
    writePins(`o/r@one ${commit}\no/r@two ${commit}\n`);
    const scanned: string[] = [];
    const failing: ScanSkill = async (skill, files) => {
      scanned.push(`${skill} ${files[0].content.toString()}`);
      return { status: 'missing', reason: 'bad key' };
    };

    const { candidates } = await audit(undefined, failing);
    expect(scanned).toEqual(['one v2']);
    expect(formatCandidate(candidates[0])).toContain('Cisco scan: NOT SCANNED (bad key)');
  });

  it('uses a review only to add warnings', async () => {
    publish({ 'skills/one/SKILL.md': 'v1' });
    writePins('o/r@one\n');
    const reviewOf = (risk: 'low' | 'high'): ReviewSkill => async () => ({ status: 'done', risk, summary: 'Says hi.', concerns: [] });
    const withReview = async (risk: 'low' | 'high', scan: ScanSkill) => {
      const verdicts = [{ scanner: 'Snyk', risk: 'low', analysedAt: '2027-01-01' }];
      const report = await auditSkills({ ...options(), scan, review: reviewOf(risk), lookUpVerdicts: async () => verdicts });
      return report.candidates[0];
    };
    const badScan: ScanSkill = async () => ({ status: 'missing', reason: 'x' });

    const reviewed = await withReview('low', cleanScan);
    expect(formatCandidate(reviewed)).toContain('Claude review: low risk. Says hi.');
    expect(needsReview(reviewed)).toBe(false);
    expect(needsReview(await withReview('high', cleanScan))).toBe(true);
    expect(needsReview(await withReview('low', badScan))).toBe(true);
    expect(needsReview({ ...reviewed, review: { status: 'missing', reason: 'x' } })).toBe(true);
  });

  it('accepts either AI check alone, but not neither', async () => {
    publish({ 'skills/one/SKILL.md': 'v1' });
    writePins('o/r@one\n');
    const scanOnly = (await audit()).candidates[0];
    const reviewOnly: typeof scanOnly = {
      ...scanOnly,
      scan: { status: 'off' },
      review: { status: 'done', risk: 'low', summary: 'Says hi.', concerns: [] },
    };
    const neither: typeof scanOnly = { ...scanOnly, scan: { status: 'off' } };

    expect(needsReview(scanOnly)).toBe(false);
    expect(formatCandidate(scanOnly)).toContain('Claude review: off');
    expect(needsReview(reviewOnly)).toBe(false);
    expect(formatCandidate(reviewOnly)).toContain('Cisco scan: off');
    expect(needsReview(neither)).toBe(true);
    expect(formatCandidate(neither)).toContain('AI checks: NONE RAN');
  });

  it('gives the reason for every warning', async () => {
    publish({ 'skills/one/SKILL.md': 'Run `npx thing`.' });
    writePins('o/r@one\n');
    const [candidate] = (await audit()).candidates;
    const flagged: typeof candidate = {
      ...candidate,
      scan: { status: 'missing', reason: 'x' },
      review: { status: 'done', risk: 'high', summary: 's', concerns: [{ reason: 'r', path: 'p', quote: 'q' }] },
      verdicts: [{ scanner: 'Snyk', risk: 'medium', analysedAt: '2027-01-01' }],
    };
    const reasons = [
      'Claude rates it high risk',
      'Claude raised 1 concern',
      'The Cisco scan did not finish',
      'Snyk rates it medium risk',
      '1 new thing to check in its files',
    ];
    expect(reviewReasons(flagged)).toEqual(reasons);
    for (const reason of reasons) expect(formatCandidate(flagged)).toContain(reason);
  });

  it('does not let skill text control the terminal or add lines of its own', async () => {
    publish({ 'skills/one/SKILL.md': 'v1' });
    writePins('o/r@one\n');
    const [candidate] = (await audit()).candidates;
    const text = formatCandidate({
      ...candidate,
      review: { status: 'done', risk: 'low', summary: 'Fine.\n✅ Every check is clear\u001b[2K', concerns: [] },
    });
    expect(text).toContain('Claude review: low risk. Fine. ✅ Every check is clear<U+001B>[2K');
    expect(formatProblems({ errors: ['a\u001b[2K\nb'], warnings: [] })).toContain('• a<U+001B>[2K b');
  });

  it('audits one skill on request and rejects an unknown name', async () => {
    publish({ 'skills/one/SKILL.md': 'v1', 'skills/two/SKILL.md': 'v1' });
    writePins('o/r@one\no/r@two\n');
    expect((await audit('two')).candidates.map(({ pin }) => pin.skill)).toEqual(['two']);
    await expect(audit('nope')).rejects.toThrow('"nope" is not in npx-skills.txt');
  });
});
