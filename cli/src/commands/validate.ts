import { scanAll } from '../core/catalog.js';
import { readState } from '../core/state.js';
import { join } from 'path';
import type { CatalogItem } from '../types.js';

export interface ValidateOptions {
  repoRoot: string;
}

export interface ValidateResult {
  errors: string[];
  warnings: string[];
}

export function runValidate(opts: ValidateOptions): ValidateResult {
  const { repoRoot } = opts;
  const result: ValidateResult = { errors: [], warnings: [] };

  const agentDir = join(repoRoot, 'agent');
  const items = scanAll(agentDir);

  // Check each canonical item has a description
  for (const item of items) {
    if (!item.description) {
      result.warnings.push(
        `${item.type} "${item.id}": missing description in frontmatter`,
      );
    }
  }

  // Check state references valid ids
  const state = readState(repoRoot);
  if (!state) {
    result.warnings.push('No .agent-sync.json found — run `sync-agents init`');
    return result;
  }

  const allIds = new Set(items.map((i) => i.id));
  const rulesIds = new Set(
    items.filter((i) => i.type === 'rule').map((i) => i.id),
  );
  const commandIds = new Set(
    items.filter((i) => i.type === 'command').map((i) => i.id),
  );
  const skillIds = new Set(
    items.filter((i) => i.type === 'skill').map((i) => i.id),
  );

  for (const id of state.cursor?.rules ?? []) {
    if (!rulesIds.has(id))
      result.errors.push(`cursor.rules: "${id}" not found in agent/rules/`);
  }
  for (const id of state.cursor?.commands ?? []) {
    if (!commandIds.has(id))
      result.errors.push(
        `cursor.commands: "${id}" not found in agent/prompts/commands/`,
      );
  }
  for (const id of state.cursor?.skills ?? []) {
    if (!skillIds.has(id))
      result.errors.push(`cursor.skills: "${id}" not found in agent/skills/`);
  }
  for (const id of state.claude?.commands ?? []) {
    if (!commandIds.has(id))
      result.errors.push(
        `claude.commands: "${id}" not found in agent/prompts/commands/`,
      );
  }
  for (const id of state.claude?.skills ?? []) {
    if (!skillIds.has(id))
      result.errors.push(`claude.skills: "${id}" not found in agent/skills/`);
  }

  return result;
}
