import { execFileSync } from 'child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { homedir, tmpdir } from 'os';
import { join } from 'path';
import { auditSkill } from '../core/skill-audit.js';
import type { Finding } from '../core/skill-audit.js';
import { parsePins, withCommits } from '../core/skill-pins.js';
import type { SkillPin } from '../core/skill-pins.js';
import { SkillRepo } from '../core/skill-repo.js';
import type { SkillVersion } from '../core/skill-repo.js';
import type { ReviewResult, ReviewSkill } from '../core/skill-reviewer.js';
import type { ScanResult, ScanSkill } from '../core/skill-scanner.js';
import { readInstalledCommits, skillFolder, unexpectedFiles } from '../core/skill-store.js';
import { fetchVerdicts, isClear } from '../core/skill-verdicts.js';
import type { Verdict } from '../core/skill-verdicts.js';

export type InstallSkills = (source: string, commit: string, skills: string[]) => void;

export interface SkillsOptions {
  configRoot: string;
  /** Override the home folder that holds .agents/skills (defaults to homedir()). */
  userDir?: string;
  /** Override where a repo is fetched from (defaults to GitHub). */
  repoUrl?: (source: string) => string;
  /** Override the skills.sh lookup. */
  lookUpVerdicts?: (source: string, skill: string) => Promise<Verdict[]>;
  /** Scans each new version with Cisco's scanner. It can only add warnings. */
  scan?: ScanSkill;
  /** Asks an AI agent to read each new version. It can only add warnings. */
  review?: ReviewSkill;
  /** Audit this listed skill alone. */
  only?: string;
}

/** A skill version nobody has approved yet: an update, or a listed skill with no commit. */
export interface Candidate {
  pin: SkillPin;
  version: SkillVersion;
  findings: Finding[];
  verdicts: Verdict[];
  /** Why there are no verdicts, when the lookup failed. */
  verdictError?: string;
  scan: ScanResult;
  review: ReviewResult;
  diff: string;
}

export interface SkillsReport {
  current: string[];
  candidates: Candidate[];
  errors: string[];
  warnings: string[];
}

export interface InstallResult {
  installed: string[];
  errors: string[];
}

/** Each one waits on AI models, so a few at a time is enough. */
const PARALLEL_CANDIDATES = 4;

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const pinsPath = (configRoot: string): string => join(configRoot, 'npx-skills.txt');
const githubUrl = (source: string): string => `https://github.com/${source}.git`;

function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return groups;
}

async function withWorkDir<T>(run: (workDir: string) => Promise<T> | T): Promise<T> {
  const workDir = mkdtempSync(join(tmpdir(), 'skills-audit-'));
  try {
    return await run(workDir);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}

/** Runs the pinned `skills` tool. It gets no terminal, so it cannot ask its own questions. */
export function npxInstaller(skillsCli: string): InstallSkills {
  return (source, commit, skills) => {
    const selected = skills.flatMap((skill) => ['--skill', skill]);
    execFileSync('npx', ['-y', skillsCli, 'add', `${source}@${commit}`, ...selected, '-g', '-y'], {
      stdio: ['ignore', 'inherit', 'inherit'],
    });
  };
}

async function auditPin(
  pin: SkillPin,
  repo: SkillRepo,
  userDir: string,
  lookUpVerdicts: NonNullable<SkillsOptions['lookUpVerdicts']>,
): Promise<{ candidate?: Candidate; warnings: string[] }> {
  const warnings: string[] = [];
  const approved = pin.commit ? repo.read(pin.skill, pin.commit) : undefined;
  const folder = skillFolder(userDir, pin.skill);
  if (approved && existsSync(folder)) {
    const unexpected = unexpectedFiles(folder, approved.files);
    if (unexpected.length) {
      warnings.push(`${pin.skill}: installed files differ from the approved commit: ${unexpected.join(', ')}`);
    }
  }

  const version = repo.read(pin.skill, repo.head);
  if (version.tree === approved?.tree) return { warnings };

  const candidate: Candidate = {
    pin,
    version,
    findings: auditSkill(version.files, approved?.files),
    verdicts: [],
    scan: { status: 'off' },
    review: { status: 'off' },
    diff: repo.diff(version, approved),
  };
  try {
    return { candidate: { ...candidate, verdicts: await lookUpVerdicts(pin.source, pin.skill) }, warnings };
  } catch (err) {
    return { candidate: { ...candidate, verdictError: messageOf(err) }, warnings };
  }
}

async function examineAll(
  candidates: Candidate[],
  { scan, review }: Pick<SkillsOptions, 'scan' | 'review'>,
  workDir: string,
): Promise<Candidate[]> {
  const examined: Candidate[] = [];
  for (let start = 0; start < candidates.length; start += PARALLEL_CANDIDATES) {
    const batch = candidates.slice(start, start + PARALLEL_CANDIDATES).map(async (candidate) => {
      const { pin, version, diff } = candidate;
      const [scanResult, reviewResult] = await Promise.all([
        scan?.(pin.skill, version.files, workDir) ?? candidate.scan,
        review?.(pin.skill, version.files, diff, workDir) ?? candidate.review,
      ]);
      return { ...candidate, scan: scanResult, review: reviewResult };
    });
    examined.push(...(await Promise.all(batch)));
  }
  return examined;
}

/** Compares every listed skill with its latest upstream version. Changes nothing. */
export async function auditSkills(options: SkillsOptions): Promise<SkillsReport> {
  const userDir = options.userDir ?? homedir();
  const repoUrl = options.repoUrl ?? githubUrl;
  const lookUpVerdicts = options.lookUpVerdicts ?? fetchVerdicts;
  const allPins = parsePins(readFileSync(pinsPath(options.configRoot), 'utf-8'));
  const pins = options.only ? allPins.filter((pin) => pin.skill === options.only) : allPins;
  if (options.only && !pins.length) throw new Error(`"${options.only}" is not in npx-skills.txt`);
  const report: SkillsReport = { current: [], candidates: [], errors: [], warnings: [] };

  const listed = new Set(allPins.map((pin) => pin.skill));
  for (const skill of readInstalledCommits(userDir).keys()) {
    if (!listed.has(skill)) report.warnings.push(`${skill}: installed but not in npx-skills.txt, so it is not audited`);
  }

  await withWorkDir(async (workDir) => {
    for (const [source, group] of groupBy(pins, (pin) => pin.source)) {
      let repo: SkillRepo;
      try {
        repo = SkillRepo.fetch(repoUrl(source), group.flatMap((pin) => pin.commit ?? []), workDir);
      } catch (err) {
        report.errors.push(`${source}: ${messageOf(err)}`);
        continue;
      }
      for (const pin of group) {
        try {
          const { candidate, warnings } = await auditPin(pin, repo, userDir, lookUpVerdicts);
          report.warnings.push(...warnings);
          if (candidate) report.candidates.push(candidate);
          else report.current.push(pin.skill);
        } catch (err) {
          report.errors.push(`${pin.skill}: ${messageOf(err)}`);
        }
      }
    }
    report.candidates = await examineAll(report.candidates, options, workDir);
  });
  return report;
}

const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`;

export const noAiCheck = ({ scan, review }: Candidate): boolean => scan.status === 'off' && review.status === 'off';

function scanReasons(scan: ScanResult): string[] {
  if (scan.status === 'missing') return ['The Cisco scan did not finish'];
  if (scan.status === 'off' || !scan.findings.length) return [];
  return [`The Cisco scan found ${plural(scan.findings.length, 'problem')}`];
}

function claudeReasons(review: ReviewResult): string[] {
  if (review.status === 'missing') return ['The Claude review did not finish'];
  if (review.status === 'off') return [];
  return [
    ...(review.risk === 'low' ? [] : [`Claude rates it ${review.risk} risk`]),
    ...(review.concerns.length ? [`Claude raised ${plural(review.concerns.length, 'concern')}`] : []),
  ];
}

function verdictReasons({ verdicts, verdictError }: Candidate): string[] {
  if (verdictError) return ['The skills.sh lookup failed'];
  if (!verdicts.length) return ['skills.sh has no result for it'];
  return verdicts.filter((verdict) => !isClear(verdict)).map(({ scanner, risk }) => `${scanner} rates it ${risk} risk`);
}

/**
 * Why something needs a closer look than a plain yes. Either AI check is enough, but every one that is
 * set up must finish clean: they are not a vote, and one never clears what the other found.
 */
export function reviewReasons(candidate: Candidate): string[] {
  const { findings, scan, review } = candidate;
  return [
    ...(noAiCheck(candidate) ? ['No AI check ran'] : []),
    ...claudeReasons(review),
    ...scanReasons(scan),
    ...verdictReasons(candidate),
    ...(findings.length ? [`${plural(findings.length, 'new thing')} to check in its files`] : []),
  ];
}

export const needsReview = (candidate: Candidate): boolean => reviewReasons(candidate).length > 0;

function checkInstalled(userDir: string, skill: string, version: SkillVersion): string | undefined {
  const folder = skillFolder(userDir, skill);
  if (!existsSync(folder)) return `${skill}: the skills tool did not install it`;
  const unexpected = unexpectedFiles(folder, version.files);
  return unexpected.length
    ? `${skill}: installed files do not match the audited commit, remove it with \`npx skills remove -g ${skill}\`: ${unexpected.join(', ')}`
    : undefined;
}

/** Installs approved versions, checks the files on disk, then records each commit in npx-skills.txt. */
export function installApproved(
  approved: Candidate[],
  options: { configRoot: string; userDir?: string; install: InstallSkills },
): InstallResult {
  const userDir = options.userDir ?? homedir();
  const result: InstallResult = { installed: [], errors: [] };
  for (const group of groupBy(approved, ({ pin, version }) => `${pin.source}@${version.commit}`).values()) {
    const { pin, version } = group[0];
    try {
      options.install(pin.source, version.commit, group.map((candidate) => candidate.pin.skill));
    } catch (err) {
      result.errors.push(`${pin.source}: ${messageOf(err)}`);
      continue;
    }
    const commits = new Map<string, string>();
    for (const candidate of group) {
      const problem = checkInstalled(userDir, candidate.pin.skill, candidate.version);
      if (problem) result.errors.push(problem);
      else commits.set(candidate.pin.skill, candidate.version.commit);
    }
    const path = pinsPath(options.configRoot);
    writeFileSync(path, withCommits(readFileSync(path, 'utf-8'), commits));
    result.installed.push(...commits.keys());
  }
  return result;
}

/** Installs listed skills that are missing, or that are at another commit, at their approved commits. */
export async function installPinned(
  options: Omit<SkillsOptions, 'lookUpVerdicts' | 'scan' | 'review' | 'only'> & { install: InstallSkills },
): Promise<InstallResult> {
  const userDir = options.userDir ?? homedir();
  const repoUrl = options.repoUrl ?? githubUrl;
  const installedCommits = readInstalledCommits(userDir);
  const result: InstallResult = { installed: [], errors: [] };

  const wanted: (SkillPin & { commit: string })[] = [];
  for (const { source, skill, commit } of parsePins(readFileSync(pinsPath(options.configRoot), 'utf-8'))) {
    const exists = existsSync(skillFolder(userDir, skill));
    if (!commit) {
      result.errors.push(`${skill}: no approved commit in npx-skills.txt. Run \`make update-skills\` to audit it.`);
    } else if (exists && !installedCommits.has(skill)) {
      result.errors.push(`${skill}: ~/.agents/skills/${skill} came from somewhere else, so it was left alone`);
    } else if (!exists || installedCommits.get(skill) !== commit) {
      wanted.push({ source, skill, commit });
    }
  }

  await withWorkDir((workDir) => {
    for (const group of groupBy(wanted, (pin) => `${pin.source}@${pin.commit}`).values()) {
      const { source, commit } = group[0];
      try {
        const repo = SkillRepo.fetch(repoUrl(source), [commit], workDir);
        const versions = group.map(({ skill }) => ({ skill, version: repo.read(skill, commit) }));
        options.install(source, commit, group.map((pin) => pin.skill));
        for (const { skill, version } of versions) {
          const problem = checkInstalled(userDir, skill, version);
          if (problem) result.errors.push(problem);
          else result.installed.push(skill);
        }
      } catch (err) {
        result.errors.push(`${source}: ${messageOf(err)}`);
      }
    }
  });
  return result;
}
