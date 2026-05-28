import { join } from 'path';
import { readState } from '../core/state.js';
import { scanRules, scanCommands, scanSkills } from '../core/catalog.js';
import { syncMcp } from '../core/mcp.js';
import * as cursor from '../installers/cursor.js';
import * as claude from '../installers/claude.js';
import type { SyncResult } from '../types.js';

export interface SyncOptions {
  check: boolean;
  repoRoot: string;
}

export function runSync(opts: SyncOptions): SyncResult {
  const { repoRoot, check } = opts;
  const result: SyncResult = {
    created: [],
    updated: [],
    unchanged: [],
    errors: [],
  };

  const state = readState(repoRoot);
  if (!state) {
    result.errors.push(
      'No .agent-sync.json found. Run `make sync-agents` (no args) to launch the picker.',
    );
    return result;
  }

  const agentDir = join(repoRoot, 'agent');

  // ── Cursor rules ────────────────────────────────────────────────────────────
  const cursorRulesDir = join(repoRoot, '.cursor', 'rules');
  const cursorRuleIds = state.cursor?.rules ?? [];
  const allRules = scanRules(agentDir);

  for (const id of cursorRuleIds) {
    const item = allRules.find((r) => r.id === id);
    if (!item) {
      result.errors.push(`cursor.rules: "${id}" not found in agent/rules/`);
      continue;
    }
    const { verb } = cursor.writeRule(item.sourcePath, cursorRulesDir, {
      dryRun: check,
    });
    bucket(result, verb, `.cursor/rules/${id}.mdc`);
  }

  // ── Cursor commands ──────────────────────────────────────────────────────────
  const cursorCommandsDir = join(repoRoot, '.cursor', 'commands');
  const cursorCommandIds = state.cursor?.commands ?? [];
  const allCommands = scanCommands(agentDir);

  for (const id of cursorCommandIds) {
    const item = allCommands.find((c) => c.id === id);
    if (!item) {
      result.errors.push(
        `cursor.commands: "${id}" not found in agent/commands/`,
      );
      continue;
    }
    const { verb } = cursor.writeCommand(item.sourcePath, cursorCommandsDir, {
      dryRun: check,
    });
    bucket(result, verb, `.cursor/commands/${id}.md`);
  }

  // ── Cursor skills ────────────────────────────────────────────────────────────
  const cursorSkillsDir = join(repoRoot, '.cursor', 'skills');
  const cursorSkillIds = state.cursor?.skills ?? [];
  const allSkills = scanSkills(agentDir);

  for (const id of cursorSkillIds) {
    const item = allSkills.find((s) => s.id === id);
    if (!item) {
      result.errors.push(`cursor.skills: "${id}" not found in agent/skills/`);
      continue;
    }
    const { verb } = cursor.writeSkill(item.sourcePath, cursorSkillsDir, {
      dryRun: check,
    });
    bucket(result, verb, `.cursor/skills/${id}/`);
  }

  // ── Claude rules → .claude/CLAUDE.md (auto-loaded every session) ────────────
  const claudeRuleIds = state.claude?.rules ?? [];
  const claudeRulePaths: string[] = [];

  for (const id of claudeRuleIds) {
    const item = allRules.find((r) => r.id === id);
    if (!item) {
      result.errors.push(`claude.rules: "${id}" not found in agent/rules/`);
      continue;
    }
    claudeRulePaths.push(item.sourcePath);
  }

  if (claudeRulePaths.length > 0 || claudeRuleIds.length === 0) {
    const claudeMdPath = join(repoRoot, '.claude', 'CLAUDE.md');
    const verb = claude.writeRulesDoc(claudeRulePaths, claudeMdPath, { dryRun: check });
    if (verb !== 'unchanged') bucket(result, verb, '.claude/CLAUDE.md');
    else result.unchanged.push('.claude/CLAUDE.md');
  }

  // ── Claude commands ──────────────────────────────────────────────────────────
  const claudeCommandsDir = join(repoRoot, '.claude', 'commands');
  const claudeCommandIds = state.claude?.commands ?? [];

  for (const id of claudeCommandIds) {
    const item = allCommands.find((c) => c.id === id);
    if (!item) {
      result.errors.push(
        `claude.commands: "${id}" not found in agent/commands/`,
      );
      continue;
    }
    const { verb } = claude.writeCommand(item.sourcePath, claudeCommandsDir, {
      dryRun: check,
    });
    bucket(result, verb, `.claude/commands/${id}.md`);
  }

  // ── Claude skills ────────────────────────────────────────────────────────────
  const claudeSkillsDir = join(repoRoot, '.claude', 'skills');
  const claudeSkillIds = state.claude?.skills ?? [];

  for (const id of claudeSkillIds) {
    const item = allSkills.find((s) => s.id === id);
    if (!item) {
      result.errors.push(`claude.skills: "${id}" not found in agent/skills/`);
      continue;
    }
    const { verb } = claude.writeSkill(item.sourcePath, claudeSkillsDir, {
      dryRun: check,
    });
    bucket(result, verb, `.claude/skills/${id}/`);
  }

  // ── MCP ──────────────────────────────────────────────────────────────────────
  const cursorMcp = state.cursor?.mcp ?? [];
  const claudeMcp = state.claude?.mcp ?? [];
  const mcpFilter = Array.from(new Set([...cursorMcp, ...claudeMcp]));

  if (!check && mcpFilter.length > 0) {
    try {
      syncMcp(repoRoot, mcpFilter);
    } catch (err) {
      result.errors.push(`mcp: ${(err as Error).message}`);
    }
  }

  return result;
}

function bucket(result: SyncResult, verb: string, path: string): void {
  if (verb === 'created') result.created.push(path);
  else if (verb === 'updated') result.updated.push(path);
  else result.unchanged.push(path);
}
