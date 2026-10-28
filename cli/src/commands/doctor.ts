import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { readState } from '../core/state.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { parseFrontmatter } from '../core/frontmatter.js';
import { getUserMcpPaths, getWorkspaceMcpPaths } from '../core/mcp.js';
import { MANAGED_BEGIN } from '../installers/claude.js';
import type { AgentSyncState, CatalogItem, ToolConfig, ToolTarget } from '../types.js';

export interface DoctorOptions {
  configRoot: string;
  workspaceRoot: string;
  /** Override the user home dir checked for user-level files (defaults to homedir()). */
  userDir?: string;
}

export interface DoctorResult {
  errors: string[];
  warnings: string[];
}

const TARGETS: ToolTarget[] = ['cursor', 'cursor-user', 'claude', 'claude-user'];
const KINDS: (keyof ToolConfig)[] = ['rules', 'commands', 'skills', 'mcp'];
const TOP_LEVEL_KEYS = new Set(['version', 'profiles', ...TARGETS]);
const TOOL_OF: Record<ToolTarget, string> = {
  cursor: 'cursor',
  'cursor-user': 'cursor',
  claude: 'claude',
  'claude-user': 'claude',
};
/** Keys each per-tool block in rule frontmatter may override. */
const OVERRIDE_KEYS: Record<string, Set<string>> = {
  cursor: new Set(['description', 'globs', 'alwaysApply']),
  claude: new Set(['globs', 'paths']),
};

function isGlobValue(value: unknown): boolean {
  return (
    value === undefined ||
    typeof value === 'string' ||
    (Array.isArray(value) && value.every((v) => typeof v === 'string'))
  );
}

function checkRuleFrontmatter(item: CatalogItem, result: DoctorResult): void {
  const where = `agent/rules/${item.id}.md`;
  const { frontmatter } = parseFrontmatter(readFileSync(item.sourcePath, 'utf-8'));
  if (typeof frontmatter.description !== 'string') {
    result.warnings.push(`${where}: no description (Cursor shows it in the rule picker)`);
  }
  if (!isGlobValue(frontmatter.globs)) {
    result.errors.push(`${where}: globs must be a string or a list of strings`);
  }
  if (frontmatter.alwaysApply !== undefined && typeof frontmatter.alwaysApply !== 'boolean') {
    result.errors.push(`${where}: alwaysApply must be true or false`);
  }
  for (const tool of ['cursor', 'claude']) {
    const block = frontmatter[tool];
    if (block === undefined) continue;
    if (!block || typeof block !== 'object' || Array.isArray(block)) {
      result.errors.push(`${where}: ${tool} must be a block of keys`);
      continue;
    }
    for (const [key, value] of Object.entries(block)) {
      if (!OVERRIDE_KEYS[tool].has(key)) {
        result.warnings.push(`${where}: ${tool}.${key} is not used by sync-agents`);
      } else if ((key === 'globs' || key === 'paths') && !isGlobValue(value)) {
        result.errors.push(`${where}: ${tool}.${key} must be a string or a list of strings`);
      }
    }
  }
}

function checkSelection(
  label: string,
  target: ToolTarget,
  config: ToolConfig,
  catalog: Record<'rules' | 'commands' | 'skills', CatalogItem[]>,
  mcpServers: string[],
  result: DoctorResult,
): void {
  for (const key of Object.keys(config)) {
    if (!KINDS.includes(key as keyof ToolConfig)) {
      result.warnings.push(`${label}.${key}: unknown key, ignored by sync-agents`);
    }
  }
  for (const kind of ['rules', 'commands', 'skills'] as const) {
    for (const id of config[kind] ?? []) {
      const item = catalog[kind].find((i) => i.id === id);
      if (!item) {
        result.errors.push(`${label}.${kind}: "${id}" not found in agent/${kind}/`);
      } else if (
        item.compatibleTools.length > 0 &&
        !item.compatibleTools.includes(TOOL_OF[target])
      ) {
        result.warnings.push(
          `${label}.${kind}: "${id}" lists compatible_tools [${item.compatibleTools.join(', ')}], not ${TOOL_OF[target]}`,
        );
      }
    }
  }
  for (const id of config.mcp ?? []) {
    if (id !== '*' && !mcpServers.includes(id)) {
      result.errors.push(`${label}.mcp: "${id}" not found in agent/mcp/mcp.dev.json`);
    }
  }
}

function readJson(path: string, label: string, result: DoctorResult): Record<string, unknown> | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf-8')) as Record<string, unknown>;
  } catch (err) {
    result.errors.push(`${label}: not valid JSON (${(err as Error).message})`);
    return null;
  }
}

/** Read-only checks for mistakes that `sync --check` cannot see. */
export function runDoctor(opts: DoctorOptions): DoctorResult {
  const { configRoot, workspaceRoot } = opts;
  const userHome = opts.userDir ?? homedir();
  const result: DoctorResult = { errors: [], warnings: [] };

  let state: AgentSyncState | null;
  try {
    state = readState(configRoot);
  } catch (err) {
    result.errors.push((err as Error).message);
    return result;
  }
  if (!state) {
    result.errors.push('No .agent-sync.json found. Create it in the repo root; see README.md.');
    return result;
  }

  const agentDir = join(configRoot, 'agent');
  const catalog = {
    rules: scanRules(agentDir),
    commands: scanCommands(agentDir),
    skills: scanSkills(agentDir),
  };

  const mcpSource = readJson(join(agentDir, 'mcp', 'mcp.dev.json'), 'agent/mcp/mcp.dev.json', result);
  const servers = (mcpSource?.mcpServers ?? mcpSource?.servers ?? {}) as Record<string, unknown>;
  const mcpServers = Object.keys(servers);

  for (const key of Object.keys(state)) {
    if (!TOP_LEVEL_KEYS.has(key)) {
      result.warnings.push(`.agent-sync.json: unknown key "${key}", ignored by sync-agents`);
    }
  }
  for (const target of TARGETS) {
    const config = state[target];
    if (config) checkSelection(target, target, config, catalog, mcpServers, result);
  }
  for (const [profile, extra] of Object.entries(state.profiles ?? {})) {
    for (const [target, config] of Object.entries(extra)) {
      const label = `profiles.${profile}.${target}`;
      if (!TARGETS.includes(target as ToolTarget)) {
        result.warnings.push(`${label}: unknown scope, ignored by sync-agents`);
        continue;
      }
      if (config) checkSelection(label, target as ToolTarget, config, catalog, mcpServers, result);
    }
  }

  for (const rule of catalog.rules) checkRuleFrontmatter(rule, result);
  for (const skill of catalog.skills) {
    if (!existsSync(join(skill.sourcePath, 'SKILL.md'))) {
      result.errors.push(`agent/skills/${skill.id}: no SKILL.md`);
    } else if (!skill.description) {
      result.warnings.push(`agent/skills/${skill.id}/SKILL.md: no description (agents use it to decide when to load the skill)`);
    }
  }

  // Sync merges into these files, and stops with an error when one does not parse.
  const userMcp = getUserMcpPaths(userHome);
  const workspaceMcp = getWorkspaceMcpPaths(workspaceRoot);
  readJson(userMcp.claude, '~/.claude.json', result);
  readJson(userMcp.cursor, '~/.cursor/mcp.json', result);
  readJson(workspaceMcp.claude, '.mcp.json', result);
  readJson(workspaceMcp.cursor, '.cursor/mcp.json', result);

  const claudeMd = join(userHome, '.claude', 'CLAUDE.md');
  if (existsSync(claudeMd) && readFileSync(claudeMd, 'utf-8').includes(MANAGED_BEGIN)) {
    result.warnings.push(
      '~/.claude/CLAUDE.md: still has the old sync-agents import block. Run `make sync-agents` to remove it.',
    );
  }

  return result;
}
