import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { readState, applyProfile } from '../core/state.js';
import { resolveProfile } from '../core/profile.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import type { AgentSyncState, ToolConfig, ToolTarget } from '../types.js';

export interface ListOptions {
  configRoot: string;
  /** Machine profile whose extra items are shown (defaults to $DOTFILES_PROFILE, then the repo's .env). */
  profile?: string;
}

/** `base`: selected for every machine. `profile`: added by the active profile only. */
export type Selection = 'base' | 'profile' | null;

export interface ListRow {
  kind: keyof ToolConfig;
  id: string;
  /** False when .agent-sync.json selects an id that agent/ does not have. */
  exists: boolean;
  scopes: Record<ToolTarget, Selection>;
}

export interface ListResult {
  profile?: string;
  rows: ListRow[];
  error?: string;
}

const TARGETS: ToolTarget[] = ['grok', 'grok-user', 'claude', 'claude-user'];
const KINDS: (keyof ToolConfig)[] = ['rules', 'commands', 'skills', 'mcp'];

function mcpServerIds(configRoot: string): string[] {
  const path = join(configRoot, 'agent', 'mcp', 'mcp.dev.json');
  if (!existsSync(path)) return [];
  try {
    const raw = JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>;
    return Object.keys((raw.mcpServers ?? raw.servers ?? {}) as Record<string, unknown>);
  } catch {
    return [];
  }
}

function selected(state: AgentSyncState, target: ToolTarget, kind: keyof ToolConfig, id: string): boolean {
  const ids = state[target]?.[kind] ?? [];
  return ids.includes(id) || (kind === 'mcp' && ids.includes('*'));
}

/** Every catalog item, and every selected id, against every scope. */
export function runList(opts: ListOptions): ListResult {
  let profile = opts.profile;
  let base: AgentSyncState | null;
  try {
    profile ??= resolveProfile(opts.configRoot);
    base = readState(opts.configRoot);
  } catch (err) {
    return { profile, rows: [], error: (err as Error).message };
  }
  if (!base) return { profile, rows: [], error: 'No .agent-sync.json found.' };
  const effective = applyProfile(base, profile);

  const agentDir = join(opts.configRoot, 'agent');
  const known: Record<keyof ToolConfig, string[]> = {
    rules: scanRules(agentDir).map((i) => i.id),
    commands: scanCommands(agentDir).map((i) => i.id),
    skills: scanSkills(agentDir).map((i) => i.id),
    mcp: mcpServerIds(opts.configRoot),
  };

  const rows: ListRow[] = [];
  for (const kind of KINDS) {
    const selectedIds = TARGETS.flatMap((t) => effective[t]?.[kind] ?? []).filter((id) => id !== '*');
    const ids = Array.from(new Set([...known[kind], ...selectedIds])).sort();
    for (const id of ids) {
      const scopes = {} as Record<ToolTarget, Selection>;
      for (const target of TARGETS) {
        scopes[target] = selected(base, target, kind, id)
          ? 'base'
          : selected(effective, target, kind, id)
            ? 'profile'
            : null;
      }
      rows.push({ kind, id, exists: known[kind].includes(id), scopes });
    }
  }
  return { profile, rows };
}

const MARK: Record<'base' | 'profile' | 'none', string> = { base: '✓', profile: 'P', none: '·' };

export function formatList(result: ListResult): string {
  const header = ['TYPE', 'ITEM', ...TARGETS.map((t) => t.toUpperCase())];
  const body = result.rows.map((row) => [
    row.kind,
    row.exists ? row.id : `${row.id} (not in agent/)`,
    ...TARGETS.map((t) => MARK[row.scopes[t] ?? 'none']),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd();

  const profileNote = result.profile
    ? `Profile: ${result.profile} (P = added by this profile only)`
    : 'Profile: none (set DOTFILES_PROFILE in .env to include profile items)';
  const table = body.length > 0 ? [line(header), ...body.map(line)] : ['Nothing in agent/ and nothing selected.'];
  return [profileNote, '', ...table].join('\n');
}
