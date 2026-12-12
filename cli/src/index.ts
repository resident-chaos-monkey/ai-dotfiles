#!/usr/bin/env node
import { Command } from 'commander';
import { existsSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { homedir } from 'os';
import { runSync } from './commands/sync.js';
import { runDoctor } from './commands/doctor.js';
import { runList, formatList } from './commands/list.js';
import { resolveProfile } from './core/profile.js';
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

if (process.argv.length === 2) program.help();
program.parse();
