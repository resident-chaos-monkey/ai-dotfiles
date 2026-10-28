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

export function getWorkspaceMcpPaths(workspaceRoot: string): { cursor: string; claude: string } {
  return {
    cursor: join(workspaceRoot, '.cursor', 'mcp.json'),
    claude: join(workspaceRoot, '.mcp.json'),
  };
}

export function getUserMcpPaths(userHome = homedir()): { cursor: string; claude: string } {
  return {
    cursor: join(userHome, '.cursor', 'mcp.json'),
    claude: join(userHome, '.claude.json'),
  };
}

export function syncMcp(
  configRoot: string,
  mcpFilter: string[],
  scope: 'workspace' | 'user',
  workspaceRoot?: string,
): { cursor: string; claude: string } | null {
  if (mcpFilter.length === 0) return null;

  const sourcePath = join(configRoot, 'agent', 'mcp', 'mcp.dev.json');
  const servers = readSourceServers(sourcePath);

  const filtered =
    mcpFilter.includes('*')
      ? servers
      : Object.fromEntries(
          Object.entries(servers).filter(([k]) => mcpFilter.includes(k)),
        );
  // Nothing to merge: leave existing files alone and create none.
  if (Object.keys(filtered).length === 0) return null;

  const paths =
    scope === 'user'
      ? getUserMcpPaths()
      : getWorkspaceMcpPaths(workspaceRoot ?? configRoot);

  mergeIntoTarget(paths.cursor, filtered);
  mergeIntoTarget(paths.claude, filtered);

  return paths;
}
