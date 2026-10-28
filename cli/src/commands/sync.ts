import { join } from 'path';
import { homedir } from 'os';
import { existsSync, readdirSync, rmSync } from 'fs';
import { readState, applyProfile } from '../core/state.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { syncMcp } from '../core/mcp.js';
import { readManifest, writeManifest } from '../core/manifest.js';
import { asSyncPaths, readCursorSkillLinks } from '../core/link-cursor-skills.js';
import * as cursor from '../installers/cursor.js';
import * as claude from '../installers/claude.js';
import type { SyncResult, ToolConfig, CatalogItem, Manifest } from '../types.js';

export interface SyncOptions {
  check: boolean;
  configRoot: string;
  workspaceRoot: string;
  /** Override the user home dir used for user-level installs (defaults to homedir()). */
  userDir?: string;
  /** Skip the prune step (default: true — prune is on). */
  prune?: boolean;
  /** Machine profile whose extra items are added (defaults to $DOTFILES_PROFILE). */
  profile?: string;
}

function bucket(result: SyncResult, verb: string, path: string): void {
  if (verb === 'created') result.created.push(path);
  else if (verb === 'updated') result.updated.push(path);
  else result.unchanged.push(path);
}

function pruneStale(
  baseDir: string,
  prior: Manifest,
  desiredFiles: Set<string>,
  desiredDirs: Set<string>,
  label: string,
  result: SyncResult,
  dryRun: boolean,
): void {
  for (const rel of prior.files) {
    if (!desiredFiles.has(rel)) {
      const abs = join(baseDir, rel);
      if (existsSync(abs)) {
        if (!dryRun) rmSync(abs, { force: true });
        result.removed.push(`${label}/${rel}`);
      }
    }
  }
  for (const rel of prior.dirs) {
    if (!desiredDirs.has(rel)) {
      const abs = join(baseDir, rel);
      if (existsSync(abs)) {
        if (!dryRun) rmSync(abs, { recursive: true, force: true });
        result.removed.push(`${label}/${rel}`);
      }
    }
  }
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
  prune: boolean,
): void {
  // Absent scope = no-op (do not prune prior installs)
  if (config === undefined) return;

  const prior = prune ? readManifest(baseDir) : { version: 1 as const, files: [], dirs: [] };
  const desiredFiles = new Set<string>();
  const desiredDirs = new Set<string>();

  const rulesDir = join(baseDir, 'rules');
  for (const id of config?.rules ?? []) {
    const item = allRules.find((r) => r.id === id);
    if (!item) { result.errors.push(`${label}.rules: "${id}" not found in agent/rules/`); continue; }
    const { verb } = cursor.writeRule(item.sourcePath, rulesDir, { dryRun });
    bucket(result, verb, `${label}/rules/${id}.mdc`);
    desiredFiles.add(`rules/${id}.mdc`);
  }

  const commandsDir = join(baseDir, 'commands');
  for (const id of config?.commands ?? []) {
    const item = allCommands.find((c) => c.id === id);
    if (!item) { result.errors.push(`${label}.commands: "${id}" not found in agent/commands/`); continue; }
    const { verb } = cursor.writeCommand(item.sourcePath, commandsDir, { dryRun });
    bucket(result, verb, `${label}/commands/${id}.md`);
    desiredFiles.add(`commands/${id}.md`);
  }

  const skillsDir = join(baseDir, 'skills');
  for (const id of config?.skills ?? []) {
    const item = allSkills.find((s) => s.id === id);
    if (!item) { result.errors.push(`${label}.skills: "${id}" not found in agent/skills/`); continue; }
    const { verb } = cursor.writeSkill(item.sourcePath, skillsDir, { dryRun });
    bucket(result, verb, `${label}/skills/${id}/`);
    desiredDirs.add(`skills/${id}`);
  }

  if (prune) {
    pruneStale(baseDir, prior, desiredFiles, desiredDirs, label, result, dryRun);
    const newManifest: Manifest = {
      version: 1,
      files: Array.from(desiredFiles).sort(),
      dirs: Array.from(desiredDirs).sort(),
    };
    writeManifest(baseDir, newManifest, dryRun);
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
  prune: boolean,
): void {
  // Absent scope = no-op (do not prune prior installs)
  if (config === undefined) return;

  const prior = prune ? readManifest(baseDir) : { version: 1 as const, files: [], dirs: [] };
  const desiredFiles = new Set<string>();
  const desiredDirs = new Set<string>();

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
      desiredFiles.add(`rules/${id}.mdc`);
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
    // CLAUDE.md is managed as a single merged file — not tracked in manifest
  }

  const commandsDir = join(baseDir, 'commands');
  for (const id of config?.commands ?? []) {
    const item = allCommands.find((c) => c.id === id);
    if (!item) { result.errors.push(`${label}.commands: "${id}" not found in agent/commands/`); continue; }
    const { verb } = claude.writeCommand(item.sourcePath, commandsDir, { dryRun });
    bucket(result, verb, `${label}/commands/${id}.md`);
    desiredFiles.add(`commands/${id}.md`);
  }

  const skillsDir = join(baseDir, 'skills');
  for (const id of config?.skills ?? []) {
    const item = allSkills.find((s) => s.id === id);
    if (!item) { result.errors.push(`${label}.skills: "${id}" not found in agent/skills/`); continue; }
    const { verb } = claude.writeSkill(item.sourcePath, skillsDir, { dryRun });
    bucket(result, verb, `${label}/skills/${id}/`);
    desiredDirs.add(`skills/${id}`);
  }

  if (prune) {
    pruneStale(baseDir, prior, desiredFiles, desiredDirs, label, result, dryRun);
    const newManifest: Manifest = {
      version: 1,
      files: Array.from(desiredFiles).sort(),
      dirs: Array.from(desiredDirs).sort(),
    };
    writeManifest(baseDir, newManifest, dryRun);
  }
}

function syncCursorUserRules(
  config: ToolConfig,
  allRules: CatalogItem[],
  userHome: string,
  result: SyncResult,
  dryRun: boolean,
  prune: boolean,
): void {
  const pluginDir = cursor.cursorUserPluginRoot(userHome);
  const ruleIds = config.rules ?? [];
  const hasPrior = existsSync(join(pluginDir, '.sync-agents.json'));
  if (ruleIds.length === 0 && !hasPrior) return;

  syncCursorTo(
    { rules: ruleIds, commands: [], skills: [], mcp: [] },
    allRules,
    [],
    [],
    pluginDir,
    '~/.cursor/plugins/local/sync-agents',
    result,
    dryRun,
    prune,
  );

  if (ruleIds.length > 0) {
    const verb = cursor.writeCursorUserPluginManifest(pluginDir, { dryRun });
    bucket(result, verb, '~/.cursor/plugins/local/sync-agents/.cursor-plugin/plugin.json');
  }

  const staleRulesDir = join(userHome, '.cursor', 'rules');
  if (!dryRun && existsSync(staleRulesDir) && readdirSync(staleRulesDir).length === 0) {
    rmSync(staleRulesDir, { recursive: true });
  }
}

export function runSync(opts: SyncOptions): SyncResult {
  const { configRoot, workspaceRoot, check } = opts;
  const userHome = opts.userDir ?? homedir();
  const prune = opts.prune ?? true;
  const result: SyncResult = { created: [], updated: [], unchanged: [], removed: [], errors: [] };

  const baseState = readState(configRoot);
  if (!baseState) {
    result.errors.push(
      'No .agent-sync.json found. Run `make sync-agents` (no args) to launch the picker.',
    );
    return result;
  }
  const profile = opts.profile ?? process.env.DOTFILES_PROFILE;
  const state = applyProfile(baseState, profile);

  const agentDir = join(configRoot, 'agent');
  const allRules = scanRules(agentDir);
  const allCommands = scanCommands(agentDir);
  const allSkills = scanSkills(agentDir);

  // ── Workspace installs ───────────────────────────────────────────────────────
  syncCursorTo(state.cursor, allRules, allCommands, allSkills,
    join(workspaceRoot, '.cursor'), '.cursor', result, check, prune);

  syncClaudeTo(state.claude, allRules, allCommands, allSkills,
    join(workspaceRoot, '.claude'), '.claude', result, check, false, prune);

  // ── User-level installs ──────────────────────────────────────────────────────
  // Commands and skills in ~/.cursor are loaded. Rules there are not, so user
  // rules go to a local plugin Cursor reads in every workspace.
  const cursorUser = state['cursor-user'];
  syncCursorTo(
    cursorUser === undefined ? undefined : { ...cursorUser, rules: [] },
    allRules, allCommands, allSkills,
    join(userHome, '.cursor'), '~/.cursor', result, check, prune);
  if (cursorUser) {
    syncCursorUserRules(cursorUser, allRules, userHome, result, check, prune);
  }

  syncClaudeTo(state['claude-user'], allRules, allCommands, allSkills,
    join(userHome, '.claude'), '~/.claude', result, check, true, prune);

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

  // Marketplace skills live in ~/.agents/skills. Cursor reads ~/.cursor/skills.
  // npx skills does not create that link for Cursor, so personal sync does.
  if (profile === 'personal') {
    const linked = readCursorSkillLinks(configRoot, userHome, check);
    if (linked) {
      const paths = asSyncPaths(linked);
      result.created.push(...paths.created);
      result.updated.push(...paths.updated);
      result.unchanged.push(...paths.unchanged);
      result.removed.push(...paths.removed);
      result.errors.push(...paths.errors);
    }
  }

  return result;
}
