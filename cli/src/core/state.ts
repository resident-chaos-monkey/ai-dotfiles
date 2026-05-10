import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import type { AgentSyncState } from '../types.js';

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
