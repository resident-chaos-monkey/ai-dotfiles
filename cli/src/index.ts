#!/usr/bin/env node
import { Command } from 'commander';
import { existsSync } from 'fs';
import { resolve, join } from 'path';
import { runSync } from './commands/sync.js';
import { runValidate } from './commands/validate.js';
import { runInit } from './commands/init.js';
import { runList } from './commands/list.js';

function findRepoRoot(): string {
  // Walk up from cwd looking for AGENTS.md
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
  .description('Distribute canonical agent/ config to tool-specific locations')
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

program
  .command('validate')
  .description('Validate canonical frontmatter and .agent-sync.json references')
  .action(() => {
    const repoRoot = findRepoRoot();
    const { errors, warnings } = runValidate({ repoRoot });
    if (warnings.length) console.warn(`Warnings:\n  ${warnings.join('\n  ')}`);
    if (errors.length) {
      console.error(`Errors:\n  ${errors.join('\n  ')}`);
      process.exit(1);
    }
    console.log('validate: all checks passed');
  });

program
  .command('init')
  .description('Create default .agent-sync.json including all eligible items')
  .option('--force', 'Overwrite existing .agent-sync.json')
  .action((opts: { force?: boolean }) => {
    const repoRoot = findRepoRoot();
    const stateFile = join(repoRoot, '.agent-sync.json');
    if (existsSync(stateFile) && !opts.force) {
      console.error(
        '.agent-sync.json already exists. Use --force to overwrite.',
      );
      process.exit(1);
    }
    const state = runInit({ repoRoot, force: opts.force ?? false });
    const counts = {
      cursorRules: state.cursor?.rules?.length ?? 0,
      cursorCommands: state.cursor?.commands?.length ?? 0,
      cursorSkills: state.cursor?.skills?.length ?? 0,
      claudeCommands: state.claude?.commands?.length ?? 0,
      claudeSkills: state.claude?.skills?.length ?? 0,
    };
    console.log(
      `Created .agent-sync.json:
  cursor: ${counts.cursorRules} rules, ${counts.cursorCommands} commands, ${counts.cursorSkills} skills
  claude: ${counts.claudeCommands} commands, ${counts.claudeSkills} skills`,
    );
  });

program
  .command('list')
  .description('List all available canonical items in agent/')
  .action(() => {
    runList({ repoRoot: findRepoRoot() });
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
