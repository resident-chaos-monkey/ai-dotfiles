import { scanAll } from '../core/catalog.js';
import { join } from 'path';

export interface ListOptions {
  repoRoot: string;
}

export function runList(opts: ListOptions): void {
  const { repoRoot } = opts;
  const agentDir = join(repoRoot, 'agent');
  const items = scanAll(agentDir);

  const byType = { rule: [] as string[], command: [] as string[], skill: [] as string[] };
  for (const item of items) {
    const line = item.description
      ? `  ${item.id.padEnd(32)} ${item.description}`
      : `  ${item.id}`;
    byType[item.type].push(line);
  }

  if (byType.rule.length) {
    console.log('\nRules (agent/rules/):');
    byType.rule.forEach((l) => console.log(l));
  }
  if (byType.command.length) {
    console.log('\nCommands (agent/prompts/commands/):');
    byType.command.forEach((l) => console.log(l));
  }
  if (byType.skill.length) {
    console.log('\nSkills (agent/skills/):');
    byType.skill.forEach((l) => console.log(l));
  }
}
