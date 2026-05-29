#!/usr/bin/env node
import { Command } from 'commander';
import { existsSync } from 'fs';
import { resolve, join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { runSync } from './commands/sync.js';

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
// Workspace target: wherever the user has cd'd into.
const workspaceRoot = process.cwd();

const program = new Command();

program
  .name('sync-agents')
  .description('Distribute canonical agent/ config to .cursor/ and .claude/')
  .version('1.0.0');

program
  .command('sync')
  .description('Regenerate all target files from .agent-sync.json')
  .option('--check', 'Dry-run: exit non-zero if anything would change')
  .option('--no-prune', 'Skip removal of stale files no longer in source')
  .action((opts: { check?: boolean; prune?: boolean }) => {
    const result = runSync({
      configRoot,
      workspaceRoot,
      check: opts.check ?? false,
      prune: opts.prune ?? true,
    });

    if (opts.check) {
      const changes = result.created.length + result.updated.length + result.removed.length;
      if (changes > 0) {
        console.error(`sync-agents: ${changes} file(s) out of sync. Run \`make sync-agents\`.`);
        process.exit(1);
      }
      console.log('sync-agents: all files up to date');
      return;
    }

    if (result.created.length) console.log(`Created:\n  ${result.created.join('\n  ')}`);
    if (result.updated.length) console.log(`Updated:\n  ${result.updated.join('\n  ')}`);
    if (result.removed.length) console.log(`Removed:\n  ${result.removed.join('\n  ')}`);
    if (result.unchanged.length)
      console.log(`Unchanged: ${result.unchanged.length} file(s)`);
    if (result.errors.length) {
      console.error(`Errors:\n  ${result.errors.join('\n  ')}`);
      process.exit(1);
    }
  });

// No subcommand → launch interactive TUI
if (process.argv.length === 2) {
  const { render } = await import('ink');
  const React = (await import('react')).default;
  const { App } = await import('./tui/App.js');
  render(React.createElement(App, { configRoot, workspaceRoot }));
} else {
  program.parse();
}
