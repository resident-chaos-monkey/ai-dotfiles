import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { homedir } from 'os';
import deepmerge from 'deepmerge';

interface McpConfig {
  mcpServers?: Record<string, unknown>;
  [key: string]: unknown;
}

function readSourceServers(sourcePath: string): Record<string, unknown> {
  if (!existsSync(sourcePath)) return {};
  const raw = JSON.parse(readFileSync(sourcePath, 'utf-8')) as Record<
    string,
    unknown
  >;
  // Canonical source uses "servers" key; normalize to mcpServers for output
  const servers = (raw.mcpServers ?? raw.servers) as
    | Record<string, unknown>
    | undefined;
  return servers ?? {};
}

function mergeIntoTarget(
  targetPath: string,
  servers: Record<string, unknown>,
): void {
  let existing: McpConfig = {};
  if (existsSync(targetPath)) {
    // Never overwrite a file we cannot read: ~/.claude.json holds far more than MCP servers.
    try {
      existing = JSON.parse(readFileSync(targetPath, 'utf-8')) as McpConfig;
    } catch (err) {
      throw new Error(`${targetPath} is not valid JSON, left unchanged: ${(err as Error).message}`);
    }
  }
  const merged: McpConfig = {
    ...existing,
    mcpServers: deepmerge(
      (existing.mcpServers as Record<string, unknown>) ?? {},
      servers,
    ),
  };
  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, JSON.stringify(merged, null, 2) + '\n', 'utf-8');
}

/** Grok Build desktop and CLI both read `.cursor/mcp.json`; Claude Code reads `.mcp.json`. */
export function getWorkspaceMcpPaths(workspaceRoot: string): { grok: string; claude: string } {
  return {
    grok: join(workspaceRoot, '.cursor', 'mcp.json'),
    claude: join(workspaceRoot, '.mcp.json'),
  };
}

/** Grok Build desktop and CLI both read `~/.cursor/mcp.json`; Claude Code reads `~/.claude.json`. */
export function getUserMcpPaths(userHome = homedir()): { grok: string; claude: string } {
  return {
    grok: join(userHome, '.cursor', 'mcp.json'),
    claude: join(userHome, '.claude.json'),
  };
}

/** The servers in agent/mcp/mcp.dev.json that `mcpFilter` selects (`*` selects all). */
export function selectMcpServers(
  configRoot: string,
  mcpFilter: string[],
): Record<string, unknown> {
  const servers = readSourceServers(join(configRoot, 'agent', 'mcp', 'mcp.dev.json'));
  if (mcpFilter.includes('*')) return servers;
  return Object.fromEntries(
    Object.entries(servers).filter(([k]) => mcpFilter.includes(k)),
  );
}

/**
 * Merges the selected servers into each target file and returns the files written,
 * or null when nothing was selected. Servers already in a target are kept.
 */
export function syncMcp(
  configRoot: string,
  mcpFilter: string[],
  targetPaths: string[],
): string[] | null {
  if (mcpFilter.length === 0) return null;
  const filtered = selectMcpServers(configRoot, mcpFilter);
  // Nothing to merge: leave existing files alone and create none.
  if (Object.keys(filtered).length === 0) return null;
  for (const path of targetPaths) mergeIntoTarget(path, filtered);
  return targetPaths;
}
