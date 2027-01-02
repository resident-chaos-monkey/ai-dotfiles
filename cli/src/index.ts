#!/usr/bin/env node
import { Command } from 'commander';
import { existsSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { homedir } from 'os';
import { createInterface } from 'readline/promises';
import { runSync } from './commands/sync.js';
import { runDoctor } from './commands/doctor.js';
import { runList, formatList } from './commands/list.js';
import { auditSkills, installApproved, installPinned, needsReview, npxInstaller } from './commands/skills.js';
import type { Candidate, InstallResult, SkillsOptions, SkillsReport } from './commands/skills.js';
import {
  formatCandidate,
  formatDiff,
  formatInstallResult,
  formatProblems,
  formatTotals,
} from './commands/skills-report.js';
import { resolveProfile } from './core/profile.js';
import { claudeReviewer } from './core/skill-reviewer.js';
import { ciscoScanner } from './core/skill-scanner.js';
import type { SyncResult } from './types.js';

function findRootFrom(start: string): string {
  let dir = start;
  for (let i = 0; i < 10; i++) {
    if (existsSync(join(dir, 'AGENTS.md'))) return dir;
    const parent = resolve(dir, '..');
    if (parent === dir) break;
    dir = parent;
  }
  return start;
}

// Config source: this repo (walk up from CLI file location).
const configRoot = findRootFrom(dirname(fileURLToPath(import.meta.url)));
// Workspace target: wherever the user has cd'd into, unless --workspace says otherwise.
// make runs the CLI from cli/, so the Makefile passes the repo root explicitly.
const WORKSPACE_OPTION = ['--workspace <dir>', 'Project to sync into (default: current directory)'] as const;
const workspaceFrom = (opts: { workspace?: string }): string => resolve(opts.workspace ?? process.cwd());

const program = new Command();

program
  .name('sync-agents')
  .description('Distribute canonical agent/ config to Grok Build (desktop app and CLI) and Claude Code')
  .version('1.0.0');

function reportSyncResult(result: SyncResult, check: boolean): void {
  if (check) {
    const changes = result.created.length + result.updated.length + result.removed.length;
    if (changes > 0) {
      console.error(`❌ sync-agents: ${changes} file(s) out of sync. Run \`make sync-agents\`.`);
      process.exit(1);
    }
    console.log('✅ sync-agents: all files up to date');
    return;
  }

  if (result.created.length) console.log(`✨ Created:\n  ${result.created.join('\n  ')}`);
  if (result.updated.length) console.log(`🔄 Updated:\n  ${result.updated.join('\n  ')}`);
  if (result.removed.length) console.log(`🗑️  Removed:\n  ${result.removed.join('\n  ')}`);
  if (result.unchanged.length)
    console.log(`💤 Unchanged: ${result.unchanged.length} file(s)`);
  if (result.errors.length) {
    console.error(`❌ Errors:\n  ${result.errors.join('\n  ')}`);
    process.exit(1);
  }
}

program
  .command('sync')
  .description('Regenerate all target files from .agent-sync.json')
  .option('--check', 'Dry-run: exit non-zero if anything would change')
  .option('--no-prune', 'Skip removal of stale files no longer in source')
  .option(...WORKSPACE_OPTION)
  .action((opts: { check?: boolean; prune?: boolean; workspace?: string }) => {
    const result = runSync({
      configRoot,
      workspaceRoot: workspaceFrom(opts),
      check: opts.check ?? false,
      prune: opts.prune ?? true,
    });

    reportSyncResult(result, opts.check ?? false);
  });

program
  .command('list')
  .description('Show every agent/ item and which scopes it syncs to (read-only)')
  .action(() => {
    const result = runList({ configRoot });
    if (result.error) {
      console.error(`❌ sync-agents list: ${result.error}`);
      process.exit(1);
    }
    console.log(formatList(result));
  });

program
  .command('profile')
  .description('Print the active machine profile, or nothing when none is set (read-only)')
  .action(() => {
    // The Makefile reads the profile through this command, so .env has exactly one parser.
    try {
      const profile = resolveProfile(configRoot);
      if (profile) console.log(profile);
    } catch (err) {
      console.error(`❌ sync-agents profile: ${(err as Error).message}`);
      process.exit(1);
    }
  });

program
  .command('doctor')
  .description('Check .agent-sync.json, agent/ frontmatter and MCP targets for mistakes (read-only)')
  .option(...WORKSPACE_OPTION)
  .action((opts: { workspace?: string }) => {
    const { errors, warnings } = runDoctor({ configRoot, workspaceRoot: workspaceFrom(opts) });
    if (warnings.length) console.log(`⚠️  Warnings:\n  ${warnings.join('\n  ')}`);
    if (errors.length) {
      console.error(`❌ Errors:\n  ${errors.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`🩺 sync-agents doctor: no errors${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
  });

const skills = program.command('skills').description('Audit, update and install the skills in npx-skills.txt');
const SKILLS_CLI_OPTION = ['--skills-cli <package>', 'The skills tool to install with, as name@version'] as const;

const SCANNER_OPTION = ['--scanner <package>', 'The Cisco skill scanner, as name==version'] as const;
const SCANNER_DATE_OPTION = [
  '--scanner-packages-before <date>',
  'Ignore scanner dependencies published after this date',
] as const;

interface ScannerFlags {
  scanner: string;
  scannerPackagesBefore: string;
}

const examinersFrom = (opts: ScannerFlags): Pick<SkillsOptions, 'scan' | 'review'> => ({
  scan: ciscoScanner({ configRoot, scannerPackage: opts.scanner, packagesBefore: opts.scannerPackagesBefore }),
  review: claudeReviewer(configRoot),
});

function printProblems(report: SkillsReport): void {
  const problems = formatProblems(report);
  if (problems) console.error(`\n${problems}`);
}

function printReport(report: SkillsReport): void {
  const total = report.candidates.length;
  report.candidates.forEach((candidate, i) => console.log(`\n${formatCandidate(candidate, { index: i + 1, total })}`));
  printProblems(report);
  console.log(`\n${formatTotals(report)}`);
}

function printInstallResult(result: InstallResult): void {
  const text = formatInstallResult(result);
  if (text) console.log(`\n${text}`);
  if (result.errors.length) process.exitCode = 1;
}

/** Asks about each candidate. One with findings needs its name typed, so it is never approved by habit. */
async function askForApproval(candidates: Candidate[]): Promise<Candidate[]> {
  const approved: Candidate[] = [];
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  // Without this, Ctrl-D leaves the question pending and Node exits as if all went well.
  const closed = new AbortController();
  prompt.on('close', () => closed.abort());
  try {
    for (const [i, candidate] of candidates.entries()) {
      const { skill } = candidate.pin;
      const yes = needsReview(candidate) ? skill : 'y';
      console.log(`\n${formatCandidate(candidate, { index: i + 1, total: candidates.length })}\n`);
      const question = `Type "${yes}" to install, "d" to read the changes, or press Enter to skip: `;
      let answer = (await prompt.question(question, { signal: closed.signal })).trim();
      while (answer === 'd') {
        console.log(`\n${formatDiff(candidate.diff)}\n`);
        answer = (await prompt.question(question, { signal: closed.signal })).trim();
      }
      if (answer === yes) approved.push(candidate);
      console.log(answer === yes ? `✅ ${skill} will be installed at the end` : `⏭️  Skipped ${skill}`);
    }
  } catch (err) {
    if (closed.signal.aborted) throw new Error('cancelled, so nothing was installed');
    throw err;
  } finally {
    prompt.close();
  }
  return approved;
}

skills
  .command('audit')
  .description('Report new versions of the listed skills and what to check in them (read-only)')
  .option('--skill <name>', 'Run the AI checks on one skill and show its full diff')
  .requiredOption(...SCANNER_OPTION)
  .requiredOption(...SCANNER_DATE_OPTION)
  .action(async (opts: ScannerFlags & { skill?: string }) => {
    // Each scan and review can be a paid model call, so the plain list leaves them out.
    const examiners = opts.skill ? examinersFrom(opts) : {};
    const report = await auditSkills({ configRoot, only: opts.skill, ...examiners });
    printReport(report);
    if (!opts.skill && report.candidates.length) {
      console.log('This list skips the AI checks. Run `make audit-skills SKILL=<name>` to run them on one skill.');
    }
    if (opts.skill) for (const { diff } of report.candidates) console.log(`\n${formatDiff(diff)}`);
    if (report.errors.length) process.exitCode = 1;
  });

skills
  .command('update')
  .description('Audit new versions, ask about each one, then install and pin the approved ones')
  .requiredOption(...SKILLS_CLI_OPTION)
  .requiredOption(...SCANNER_OPTION)
  .requiredOption(...SCANNER_DATE_OPTION)
  .action(async (opts: ScannerFlags & { skillsCli: string }) => {
    // Only a person at a terminal can approve. Agents and scripts get the report.
    const canApprove = process.stdin.isTTY && process.stdout.isTTY;
    if (canApprove) console.log('🔎 Checking for new versions and auditing them. This can take a few minutes.');
    const report = await auditSkills({ configRoot, ...(canApprove ? examinersFrom(opts) : {}) });
    if (!canApprove) {
      printReport(report);
      if (report.candidates.length) console.log('Nothing was installed. Run `make update-skills` in a terminal to approve.');
      if (report.errors.length) process.exitCode = 1;
      return;
    }
    printProblems(report);
    console.log(`\n${formatTotals(report)}`);
    if (report.candidates.length) console.log('Nothing is installed until you have answered for every skill.');
    if (report.errors.length) process.exitCode = 1;
    const approved = await askForApproval(report.candidates);
    const skipped = report.candidates.length - approved.length;
    if (report.candidates.length) console.log(`\n${approved.length} to install, ${skipped} skipped`);
    if (!approved.length) return;
    printInstallResult(installApproved(approved, { configRoot, install: npxInstaller(opts.skillsCli) }));
  });

skills
  .command('install')
  .description('Install the listed skills at their approved commits')
  .requiredOption(...SKILLS_CLI_OPTION)
  .action(async (opts: { skillsCli: string }) => {
    const result = await installPinned({ configRoot, install: npxInstaller(opts.skillsCli) });
    printInstallResult(result);
    if (!result.installed.length && !result.errors.length) {
      console.log('✅ install-skills: every skill in npx-skills.txt is installed at its approved commit');
    }
  });

if (process.argv.length === 2) program.help();
program.parseAsync().catch((err: unknown) => {
  console.error(`❌ sync-agents: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
