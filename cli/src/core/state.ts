import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { AgentSyncState, ToolConfig, ToolTarget } from '../types.js';

const STATE_FILE = '.agent-sync.json';

export function readState(repoRoot: string): AgentSyncState | null {
  const path = join(repoRoot, STATE_FILE);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as AgentSyncState;
  } catch (err) {
    throw new Error(`Failed to parse ${STATE_FILE}: ${(err as Error).message}`);
  }
}

export function writeState(repoRoot: string, state: AgentSyncState): void {
  const path = join(repoRoot, STATE_FILE);
  writeFileSync(path, JSON.stringify(state, null, 2) + '\n', 'utf-8');
}

const TARGETS: ToolTarget[] = ['cursor', 'cursor-user', 'claude', 'claude-user'];
const KINDS: (keyof ToolConfig)[] = ['rules', 'commands', 'skills', 'mcp'];

/** Adds the named profile's items to the base state. Unknown or missing profile is a no-op. */
export function applyProfile(state: AgentSyncState, profile: string | undefined): AgentSyncState {
  const extra = profile ? state.profiles?.[profile] : undefined;
  if (!extra) return state;
  const merged: AgentSyncState = { ...state };
  for (const target of TARGETS) {
    const add = extra[target];
    if (!add) continue;
    const base = state[target] ?? {};
    const out: ToolConfig = { ...base };
    for (const kind of KINDS) {
      const items = [...(base[kind] ?? []), ...(add[kind] ?? [])];
      if (items.length > 0 || base[kind]) out[kind] = Array.from(new Set(items));
    }
    merged[target] = out;
  }
  return merged;
}
