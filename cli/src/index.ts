#!/usr/bin/env node
import { Command } from 'commander';
import { existsSync } from 'fs';
import { resolve, join } from 'path';
import { runSync } from './commands/sync.js';

function findRepoRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 10; i++) {
    if (existsSync(join(dir, 'AGENTS.md'))) return dir;
    const parent = resolve(dir, '..');
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

const program = new Command();

program
  .name('sync-agents')
  .description('Distribute canonical agent/ config to .cursor/ and .claude/')
  .version('1.0.0');

program
  .command('sync')
  .description('Regenerate all target files from .agent-sync.json')
  .option('--check', 'Dry-run: exit non-zero if anything would change')
  .action((opts: { check?: boolean }) => {
    const repoRoot = findRepoRoot();
    const result = runSync({ repoRoot, check: opts.check ?? false });

    if (opts.check) {
      const changes = result.created.length + result.updated.length;
      if (changes > 0) {
        console.error(`sync-agents: ${changes} file(s) out of sync. Run \`make sync-agents\`.`);
        process.exit(1);
      }
      console.log('sync-agents: all files up to date');
      return;
    }

    if (result.created.length) console.log(`Created:\n  ${result.created.join('\n  ')}`);
    if (result.updated.length) console.log(`Updated:\n  ${result.updated.join('\n  ')}`);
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
  render(React.createElement(App, { repoRoot: findRepoRoot() }));
} else {
  program.parse();
}
