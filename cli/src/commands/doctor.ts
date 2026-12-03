import { existsSync, readFileSync } from 'fs';
import { spawnSync } from 'child_process';
import { join } from 'path';
import { homedir } from 'os';
import { readState } from '../core/state.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { parseFrontmatter } from '../core/frontmatter.js';
import { getUserMcpPaths, getWorkspaceMcpPaths, selectMcpServers } from '../core/mcp.js';
import { SKILL_NAME, commandSkillProblems } from '../installers/agents-skills.js';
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

const TARGETS: ToolTarget[] = ['grok', 'grok-user', 'claude', 'claude-user'];
const KINDS: (keyof ToolConfig)[] = ['rules', 'commands', 'skills', 'mcp'];
const TOP_LEVEL_KEYS = new Set(['version', 'profiles', ...TARGETS]);
const TOOL_OF: Record<ToolTarget, string> = {
  grok: 'grok',
  'grok-user': 'grok',
  claude: 'claude',
  'claude-user': 'claude',
};
/** Scope keys from before Cursor became Grok Build, and what replaced them. */
const RENAMED_KEYS: Record<string, string> = { cursor: 'grok', 'cursor-user': 'grok-user' };
/** Each Grok scope and the Claude scope at the same level, whose skills both Grok Build surfaces also read. */
const GROK_SCOPES = [
  { target: 'grok', claudeScope: 'claude', claudeSkills: '.claude/skills' },
  { target: 'grok-user', claudeScope: 'claude-user', claudeSkills: '~/.claude/skills' },
] as const;
const isGrok = (target: ToolTarget): boolean => target === 'grok' || target === 'grok-user';
/** Keys each per-tool block in rule frontmatter may override. `grok` applies to the desktop app's .mdc rules. */
const OVERRIDE_KEYS: Record<string, Set<string>> = {
  grok: new Set(['description', 'globs', 'alwaysApply']),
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
    result.warnings.push(`${where}: no description (Grok Build desktop shows it in the rule picker)`);
  }
  if (!isGlobValue(frontmatter.globs)) {
    result.errors.push(`${where}: globs must be a string or a list of strings`);
  }
  if (frontmatter.alwaysApply !== undefined && typeof frontmatter.alwaysApply !== 'boolean') {
    result.errors.push(`${where}: alwaysApply must be true or false`);
  }
  if (frontmatter.cursor !== undefined) {
    result.errors.push(`${where}: the cursor: block is now grok: (Cursor became Grok Build)`);
  }
  for (const tool of ['grok', 'claude']) {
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

function hasScope(item: CatalogItem): boolean {
  const { frontmatter } = parseFrontmatter(readFileSync(item.sourcePath, 'utf-8'));
  const claude = (frontmatter.claude ?? {}) as Record<string, unknown>;
  return [frontmatter.globs, frontmatter.paths, claude.globs, claude.paths].some(
    (v) => (typeof v === 'string' && v !== '') || (Array.isArray(v) && v.length > 0),
  );
}

/** A command becomes a skill in .agents/skills, which needs a valid name and a description. */
function checkGrokCommand(
  label: string,
  skillsDir: string,
  item: CatalogItem,
  config: ToolConfig,
  result: DoctorResult,
): void {
  const { frontmatter, body } = parseFrontmatter(readFileSync(item.sourcePath, 'utf-8'));
  for (const problem of commandSkillProblems(item.id, frontmatter)) {
    result.errors.push(`${label}.commands: "${item.id}" ${problem}`);
  }
  if ((config.skills ?? []).includes(item.id)) {
    result.errors.push(`${label}.commands: "${item.id}" is also selected as a skill; both would write ${skillsDir}/${item.id}/`);
  }
  if (/\$ARGUMENTS|\$[1-9]/.test(body)) {
    result.warnings.push(`${label}.commands: "${item.id}" uses $ARGUMENTS or $1, and Grok Build documents no argument substitution for skills`);
  }
}

/** Grok Build requires a skill's name to be lowercase-hyphenated and to match its folder. */
function checkGrokSkill(label: string, item: CatalogItem, result: DoctorResult): void {
  const skillMd = join(item.sourcePath, 'SKILL.md');
  if (!existsSync(skillMd)) return; // reported once, below
  const { frontmatter } = parseFrontmatter(readFileSync(skillMd, 'utf-8'));
  if (frontmatter.name !== item.id) {
    result.errors.push(`${label}.skills: "${item.id}" SKILL.md name must equal its folder name for Grok Build`);
  } else if (!SKILL_NAME.test(item.id)) {
    result.errors.push(`${label}.skills: "${item.id}" must be lowercase letters, numbers and hyphens for Grok Build`);
  }
}

/** True when git ignores `relPath` in the repo at `root`; null when `root` is not a git repo. */
function gitIgnores(root: string, relPath: string): boolean | null {
  const run = spawnSync('git', ['-C', root, 'check-ignore', '-q', '--', relPath], { stdio: 'ignore' });
  if (run.status === 0) return true;
  if (run.status === 1) return false;
  return null;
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
      } else if (kind === 'commands' && isGrok(target)) {
        checkGrokCommand(label, target === 'grok' ? '.agents/skills' : '~/.agents/skills', item, config, result);
      } else if (kind === 'skills' && isGrok(target)) {
        checkGrokSkill(label, item, result);
      } else if (kind === 'rules' && isGrok(target) && hasScope(item)) {
        result.warnings.push(
          `${label}.rules: "${id}" has globs or paths; the Grok Build desktop app applies them, but the CLI ignores rule frontmatter and loads it in every session`,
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
    if (RENAMED_KEYS[key]) {
      result.errors.push(`.agent-sync.json: "${key}" is now "${RENAMED_KEYS[key]}" (Cursor became Grok Build)`);
    } else if (!TOP_LEVEL_KEYS.has(key)) {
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
  readJson(userMcp.grok, '~/.cursor/mcp.json', result);
  readJson(workspaceMcp.claude, '.mcp.json', result);
  readJson(workspaceMcp.grok, '.cursor/mcp.json', result);

  const selectedIn = (target: ToolTarget, kind: keyof ToolConfig): string[] => [
    ...(state[target]?.[kind] ?? []),
    ...Object.values(state.profiles ?? {}).flatMap((p) => p[target]?.[kind] ?? []),
  ];
  for (const { target, claudeScope, claudeSkills } of GROK_SCOPES) {
    // Both Grok Build surfaces also read Claude Code's skill folder, so a skill
    // selected for the Grok scope and the Claude scope at the same level loads twice.
    const forClaude = new Set(selectedIn(claudeScope, 'skills'));
    for (const id of new Set(selectedIn(target, 'skills'))) {
      if (forClaude.has(id)) {
        result.warnings.push(
          `${target}.skills: "${id}" is also synced to ${claudeSkills}, which Grok Build reads too, so it loads twice; select it for ${claudeScope} only`,
        );
      }
    }
    // The CLI also reads Claude Code's MCP config by default (GROK_CLAUDE_MCPS_ENABLED).
    if (!mcpSource) continue;
    const both = Object.keys(selectMcpServers(configRoot, selectedIn(target, 'mcp'))).filter(
      (name) => name in selectMcpServers(configRoot, selectedIn(claudeScope, 'mcp')),
    );
    if (both.length > 0) {
      result.warnings.push(
        `${target}.mcp: ${both.join(', ')} also synced for ${claudeScope}; Grok Build CLI reads Claude Code's MCP config too, so it may list them twice`,
      );
    }
  }

  // Grok Bot and Grok Build cloud agents work on a clone of the repo, so they can
  // only see project rules and skills that are committed.
  const projectRules = selectedIn('grok', 'rules');
  if (projectRules.length > 0 && gitIgnores(workspaceRoot, `.cursor/rules/${projectRules[0]}.mdc`)) {
    result.warnings.push(
      '.cursor/rules is gitignored here; commit it so Grok Bot and Grok Build cloud agents, which work on a clone, can see the grok rules',
    );
  }
  const projectSkills = [...selectedIn('grok', 'skills'), ...selectedIn('grok', 'commands')];
  if (projectSkills.length > 0 && gitIgnores(workspaceRoot, `.agents/skills/${projectSkills[0]}/SKILL.md`)) {
    result.warnings.push(
      '.agents/skills is gitignored here; commit it so Grok Bot and Grok Build cloud agents, which work on a clone, can see the grok skills',
    );
  }

  const claudeMd = join(userHome, '.claude', 'CLAUDE.md');
  if (existsSync(claudeMd) && readFileSync(claudeMd, 'utf-8').includes(MANAGED_BEGIN)) {
    result.warnings.push(
      '~/.claude/CLAUDE.md: still has the old sync-agents import block. Run `make sync-agents` to remove it.',
    );
  }

  return result;
}
