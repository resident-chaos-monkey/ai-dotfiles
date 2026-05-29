import { join } from 'path';
import { homedir } from 'os';
import { readState } from '../core/state.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { syncMcp } from '../core/mcp.js';
import * as cursor from '../installers/cursor.js';
import * as claude from '../installers/claude.js';
import type { SyncResult, ToolConfig, CatalogItem } from '../types.js';

export interface SyncOptions {
  check: boolean;
  configRoot: string;
  workspaceRoot: string;
  /** Override the user home dir used for user-level installs (defaults to homedir()). */
  userDir?: string;
}

function bucket(result: SyncResult, verb: string, path: string): void {
  if (verb === 'created') result.created.push(path);
  else if (verb === 'updated') result.updated.push(path);
  else result.unchanged.push(path);
}

function syncCursorTo(
  config: ToolConfig | undefined,
  allRules: CatalogItem[],
  allCommands: CatalogItem[],
  allSkills: CatalogItem[],
  baseDir: string,
  label: string,
  result: SyncResult,
  dryRun: boolean,
): void {
  const rulesDir = join(baseDir, 'rules');
  for (const id of config?.rules ?? []) {
    const item = allRules.find((r) => r.id === id);
    if (!item) { result.errors.push(`${label}.rules: "${id}" not found in agent/rules/`); continue; }
    const { verb } = cursor.writeRule(item.sourcePath, rulesDir, { dryRun });
    bucket(result, verb, `${label}/rules/${id}.mdc`);
  }

  const commandsDir = join(baseDir, 'commands');
  for (const id of config?.commands ?? []) {
    const item = allCommands.find((c) => c.id === id);
    if (!item) { result.errors.push(`${label}.commands: "${id}" not found in agent/commands/`); continue; }
    const { verb } = cursor.writeCommand(item.sourcePath, commandsDir, { dryRun });
    bucket(result, verb, `${label}/commands/${id}.md`);
  }

  const skillsDir = join(baseDir, 'skills');
  for (const id of config?.skills ?? []) {
    const item = allSkills.find((s) => s.id === id);
    if (!item) { result.errors.push(`${label}.skills: "${id}" not found in agent/skills/`); continue; }
    const { verb } = cursor.writeSkill(item.sourcePath, skillsDir, { dryRun });
    bucket(result, verb, `${label}/skills/${id}/`);
  }
}

function syncClaudeTo(
  config: ToolConfig | undefined,
  allRules: CatalogItem[],
  allCommands: CatalogItem[],
  allSkills: CatalogItem[],
  baseDir: string,
  label: string,
  result: SyncResult,
  dryRun: boolean,
  perFile: boolean,
): void {
  const ruleIds = config?.rules ?? [];

  if (perFile) {
    // User-level: write each rule as a separate .mdc file, then update the
    // managed section in ~/.claude/CLAUDE.md so Claude Code can load them.
    const rulesDir = join(baseDir, 'rules');
    for (const id of ruleIds) {
      const item = allRules.find((r) => r.id === id);
      if (!item) { result.errors.push(`${label}.rules: "${id}" not found in agent/rules/`); continue; }
      const { verb } = cursor.writeRule(item.sourcePath, rulesDir, { dryRun });
      bucket(result, verb, `${label}/rules/${id}.mdc`);
    }
    const installedIds = ruleIds.filter((id) => allRules.some((r) => r.id === id));
    const claudeMdPath = join(baseDir, 'CLAUDE.md');
    const verb = claude.writeManagedSection(installedIds, claudeMdPath, { dryRun });
    if (verb !== 'unchanged') bucket(result, verb, `${label}/CLAUDE.md`);
    else result.unchanged.push(`${label}/CLAUDE.md`);
  } else {
    // Workspace-level: merge all rules into a single CLAUDE.md (auto-loaded every session)
    const rulePaths: string[] = [];
    for (const id of ruleIds) {
      const item = allRules.find((r) => r.id === id);
      if (!item) { result.errors.push(`${label}.rules: "${id}" not found in agent/rules/`); continue; }
      rulePaths.push(item.sourcePath);
    }
    if (rulePaths.length > 0 || ruleIds.length === 0) {
      const claudeMdPath = join(baseDir, 'CLAUDE.md');
      const verb = claude.writeRulesDoc(rulePaths, claudeMdPath, { dryRun });
      if (verb !== 'unchanged') bucket(result, verb, `${label}/CLAUDE.md`);
      else result.unchanged.push(`${label}/CLAUDE.md`);
    }
  }

  const commandsDir = join(baseDir, 'commands');
  for (const id of config?.commands ?? []) {
    const item = allCommands.find((c) => c.id === id);
    if (!item) { result.errors.push(`${label}.commands: "${id}" not found in agent/commands/`); continue; }
    const { verb } = claude.writeCommand(item.sourcePath, commandsDir, { dryRun });
    bucket(result, verb, `${label}/commands/${id}.md`);
  }

  const skillsDir = join(baseDir, 'skills');
  for (const id of config?.skills ?? []) {
    const item = allSkills.find((s) => s.id === id);
    if (!item) { result.errors.push(`${label}.skills: "${id}" not found in agent/skills/`); continue; }
    const { verb } = claude.writeSkill(item.sourcePath, skillsDir, { dryRun });
    bucket(result, verb, `${label}/skills/${id}/`);
  }
}

export function runSync(opts: SyncOptions): SyncResult {
  const { configRoot, workspaceRoot, check } = opts;
  const userHome = opts.userDir ?? homedir();
  const result: SyncResult = { created: [], updated: [], unchanged: [], errors: [] };

  const state = readState(configRoot);
  if (!state) {
    result.errors.push(
      'No .agent-sync.json found. Run `make sync-agents` (no args) to launch the picker.',
    );
    return result;
  }

  const agentDir = join(configRoot, 'agent');
  const allRules = scanRules(agentDir);
  const allCommands = scanCommands(agentDir);
  const allSkills = scanSkills(agentDir);

  // ── Workspace installs ───────────────────────────────────────────────────────
  syncCursorTo(state.cursor, allRules, allCommands, allSkills,
    join(workspaceRoot, '.cursor'), '.cursor', result, check);

  syncClaudeTo(state.claude, allRules, allCommands, allSkills,
    join(workspaceRoot, '.claude'), '.claude', result, check, false);

  // ── User-level installs ──────────────────────────────────────────────────────
  syncCursorTo(state['cursor-user'], allRules, allCommands, allSkills,
    join(userHome, '.cursor'), '~/.cursor', result, check);

  syncClaudeTo(state['claude-user'], allRules, allCommands, allSkills,
    join(userHome, '.claude'), '~/.claude', result, check, true);

  // ── MCP ──────────────────────────────────────────────────────────────────────
  if (!check) {
    const workspaceMcp = Array.from(new Set([
      ...(state.cursor?.mcp ?? []),
      ...(state.claude?.mcp ?? []),
    ]));
    if (workspaceMcp.length > 0) {
      try {
        syncMcp(configRoot, workspaceMcp, 'workspace', workspaceRoot);
      } catch (err) {
        result.errors.push(`mcp (workspace): ${(err as Error).message}`);
      }
    }

    const userMcp = Array.from(new Set([
      ...(state['cursor-user']?.mcp ?? []),
      ...(state['claude-user']?.mcp ?? []),
    ]));
    if (userMcp.length > 0) {
      try {
        syncMcp(configRoot, userMcp, 'user');
      } catch (err) {
        result.errors.push(`mcp (user): ${(err as Error).message}`);
      }
    }
  }

  return result;
}
