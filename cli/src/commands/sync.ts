import { join } from 'path';
import { homedir } from 'os';
import { existsSync, rmSync } from 'fs';
import { readState, applyProfile } from '../core/state.js';
import { resolveProfile } from '../core/profile.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { syncMcp, getUserMcpPaths, getWorkspaceMcpPaths } from '../core/mcp.js';
import { readManifest, writeManifest } from '../core/manifest.js';
import * as desktop from '../installers/grok-desktop.js';
import * as cli from '../installers/grok-cli.js';
import * as agentsSkills from '../installers/agents-skills.js';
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
  /** Machine profile whose extra items are added (defaults to $DOTFILES_PROFILE, then the repo's .env). */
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
    // User-level: write each rule as a separate .md file. Claude Code loads
    // ~/.claude/rules/ by itself, so ~/.claude/CLAUDE.md is left alone.
    const rulesDir = join(baseDir, 'rules');
    for (const id of ruleIds) {
      const item = allRules.find((r) => r.id === id);
      if (!item) { result.errors.push(`${label}.rules: "${id}" not found in agent/rules/`); continue; }
      const { verb } = claude.writeRule(item.sourcePath, rulesDir, { dryRun });
      bucket(result, verb, `${label}/rules/${id}.md`);
      desiredFiles.add(`rules/${id}.md`);
    }
    const verb = claude.removeManagedSection(join(baseDir, 'CLAUDE.md'), { dryRun });
    if (verb !== 'unchanged') bucket(result, verb, `${label}/CLAUDE.md`);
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

/** A folder sync-agents writes into, and what it installed there (tracked in its manifest). */
interface Tracked {
  baseDir: string;
  label: string;
  prior: Manifest;
  files: Set<string>;
  dirs: Set<string>;
}

function track(baseDir: string, label: string, prune: boolean): Tracked {
  const prior = prune ? readManifest(baseDir) : { version: 1 as const, files: [], dirs: [] };
  return { baseDir, label, prior, files: new Set(), dirs: new Set() };
}

function finish(t: Tracked, result: SyncResult, dryRun: boolean, prune: boolean): void {
  if (!prune) return;
  pruneStale(t.baseDir, t.prior, t.files, t.dirs, t.label, result, dryRun);
  writeManifest(t.baseDir, {
    version: 1,
    files: Array.from(t.files).sort(),
    dirs: Array.from(t.dirs).sort(),
  }, dryRun);
}

type Catalog = { rules: CatalogItem[]; commands: CatalogItem[]; skills: CatalogItem[] };

interface GrokPaths {
  /** Where the desktop app's `.mdc` rules go (its `rules/` folder is under this). */
  desktop: Tracked;
  /** Workspace: `.grok/`, one `.md` per rule. User: null, rules go into `~/.grok/AGENTS.md`. */
  cli: Tracked | null;
  cliAgentsMd: string | null;
  /** `.agents/` or `~/.agents/`: skills both surfaces read. */
  agents: Tracked;
}

/**
 * Grok Build has two surfaces with partly shared config:
 * - rules: the desktop app reads `.mdc` files, the CLI reads `.md` files or AGENTS.md,
 *   so each rule is written twice;
 * - skills: both read `.agents/skills/`, so one copy; commands become skills there;
 * - MCP: both read `.cursor/mcp.json` (written in runSync).
 */
function syncGrok(
  scope: 'grok' | 'grok-user',
  config: ToolConfig | undefined,
  catalog: Catalog,
  paths: GrokPaths,
  result: SyncResult,
  dryRun: boolean,
  prune: boolean,
): void {
  // Absent scope = no-op (do not prune prior installs)
  if (config === undefined) return;

  const rules: CatalogItem[] = [];
  for (const id of config.rules ?? []) {
    const item = catalog.rules.find((r) => r.id === id);
    if (!item) { result.errors.push(`${scope}.rules: "${id}" not found in agent/rules/`); continue; }
    rules.push(item);
  }

  for (const item of rules) {
    const { verb } = desktop.writeRule(item.sourcePath, join(paths.desktop.baseDir, 'rules'), { dryRun });
    bucket(result, verb, `${paths.desktop.label}/rules/${item.id}.mdc`);
    paths.desktop.files.add(`rules/${item.id}.mdc`);
  }
  if (scope === 'grok-user' && rules.length > 0) {
    const verb = desktop.writeUserPluginManifest(paths.desktop.baseDir, { dryRun });
    bucket(result, verb, `${paths.desktop.label}/.cursor-plugin/plugin.json`);
  }
  finish(paths.desktop, result, dryRun, prune);

  if (paths.cli) {
    for (const item of rules) {
      const { verb } = cli.writeRule(item.sourcePath, join(paths.cli.baseDir, 'rules'), { dryRun });
      bucket(result, verb, `${paths.cli.label}/rules/${item.id}.md`);
      paths.cli.files.add(`rules/${item.id}.md`);
    }
    finish(paths.cli, result, dryRun, prune);
  }
  if (paths.cliAgentsMd) {
    const verb = cli.writeRulesBlock(rules.map((r) => r.sourcePath), paths.cliAgentsMd, { dryRun });
    if (verb !== 'unchanged' || rules.length > 0) bucket(result, verb, '~/.grok/AGENTS.md');
  }

  // Skills share .agents/skills with skills installed by other tools (npx skills).
  // Never overwrite a folder sync-agents did not create.
  const agents = paths.agents;
  const skillsDir = join(agents.baseDir, 'skills');
  const claim = (id: string, kind: 'skills' | 'commands'): boolean => {
    const rel = `skills/${id}`;
    if (agents.dirs.has(rel)) {
      result.errors.push(`${scope}.commands: "${id}" is also selected as a skill; both would write ${agents.label}/${rel}/`);
      return false;
    }
    if (existsSync(join(agents.baseDir, rel)) && !agents.prior.dirs.includes(rel)) {
      result.errors.push(`${scope}.${kind}: ${agents.label}/${rel}/ already exists and was not installed by sync-agents; left unchanged`);
      return false;
    }
    return true;
  };
  for (const id of config.skills ?? []) {
    const item = catalog.skills.find((s) => s.id === id);
    if (!item) { result.errors.push(`${scope}.skills: "${id}" not found in agent/skills/`); continue; }
    if (!claim(id, 'skills')) continue;
    const { verb } = claude.writeSkill(item.sourcePath, skillsDir, { dryRun });
    bucket(result, verb, `${agents.label}/skills/${id}/`);
    agents.dirs.add(`skills/${id}`);
  }
  for (const id of config.commands ?? []) {
    const item = catalog.commands.find((c) => c.id === id);
    if (!item) { result.errors.push(`${scope}.commands: "${id}" not found in agent/commands/`); continue; }
    if (!claim(id, 'commands')) continue;
    try {
      const { verb } = agentsSkills.writeCommandAsSkill(item.sourcePath, skillsDir, { dryRun });
      bucket(result, verb, `${agents.label}/skills/${id}/`);
      agents.dirs.add(`skills/${id}`);
    } catch (err) {
      result.errors.push(`${scope}.commands: ${(err as Error).message}`);
    }
  }
  finish(agents, result, dryRun, prune);
}

function runMcp(
  configRoot: string,
  ids: string[] | undefined,
  target: string,
  label: string,
  result: SyncResult,
): void {
  try {
    syncMcp(configRoot, ids ?? [], [target]);
  } catch (err) {
    result.errors.push(`mcp (${label}): ${(err as Error).message}`);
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
      'No .agent-sync.json found. Create it in the repo root; see README.md.',
    );
    return result;
  }
  const profile = opts.profile ?? resolveProfile(configRoot);
  const state = applyProfile(baseState, profile);

  const agentDir = join(configRoot, 'agent');
  const catalog: Catalog = {
    rules: scanRules(agentDir),
    commands: scanCommands(agentDir),
    skills: scanSkills(agentDir),
  };

  // ── Workspace ────────────────────────────────────────────────────────────────
  syncGrok('grok', state.grok, catalog, {
    desktop: track(join(workspaceRoot, '.cursor'), '.cursor', prune),
    cli: track(join(workspaceRoot, '.grok'), '.grok', prune),
    cliAgentsMd: null,
    agents: track(join(workspaceRoot, '.agents'), '.agents', prune),
  }, result, check, prune);

  syncClaudeTo(state.claude, catalog.rules, catalog.commands, catalog.skills,
    join(workspaceRoot, '.claude'), '.claude', result, check, false, prune);

  // ── User level ───────────────────────────────────────────────────────────────
  syncGrok('grok-user', state['grok-user'], catalog, {
    desktop: track(desktop.desktopUserPluginRoot(userHome), '~/.cursor/plugins/local/sync-agents', prune),
    cli: null,
    cliAgentsMd: join(userHome, '.grok', 'AGENTS.md'),
    agents: track(join(userHome, '.agents'), '~/.agents', prune),
  }, result, check, prune);

  syncClaudeTo(state['claude-user'], catalog.rules, catalog.commands, catalog.skills,
    join(userHome, '.claude'), '~/.claude', result, check, true, prune);

  // ── MCP: merged into JSON, never pruned, so not part of --check ─────────────
  if (!check) {
    const ws = getWorkspaceMcpPaths(workspaceRoot);
    const user = getUserMcpPaths(userHome);
    runMcp(configRoot, state.grok?.mcp, ws.grok, 'grok', result);
    runMcp(configRoot, state.claude?.mcp, ws.claude, 'claude', result);
    runMcp(configRoot, state['grok-user']?.mcp, user.grok, 'grok-user', result);
    runMcp(configRoot, state['claude-user']?.mcp, user.claude, 'claude-user', result);
  }

  return result;
}
