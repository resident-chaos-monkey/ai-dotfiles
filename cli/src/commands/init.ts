import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { writeState } from '../core/state.js';
import { join } from 'path';
import type { AgentSyncState, CatalogItem } from '../types.js';

export interface InitOptions {
  repoRoot: string;
  force: boolean;
}

function eligibleIds(items: CatalogItem[], tool: string): string[] {
  return items
    .filter(
      (item) =>
        item.compatibleTools.length === 0 ||
        item.compatibleTools.includes(tool),
    )
    .map((item) => item.id);
}

export function runInit(opts: InitOptions): AgentSyncState {
  const { repoRoot } = opts;
  const agentDir = join(repoRoot, 'agent');

  const rules = scanRules(agentDir);
  const commands = scanCommands(agentDir);
  const skills = scanSkills(agentDir);

  const state: AgentSyncState = {
    version: 1,
    cursor: {
      rules: eligibleIds(rules, 'cursor'),
      commands: eligibleIds(commands, 'cursor'),
      skills: eligibleIds(skills, 'cursor'),
      mcp: ['*'],
    },
    claude: {
      commands: eligibleIds(commands, 'claude'),
      skills: eligibleIds(skills, 'claude'),
      mcp: ['*'],
    },
  };

  writeState(repoRoot, state);
  return state;
}
