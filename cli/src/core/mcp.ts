import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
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
    try {
      existing = JSON.parse(readFileSync(targetPath, 'utf-8')) as McpConfig;
    } catch {
      existing = {};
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

export function syncMcp(
  repoRoot: string,
  mcpFilter: string[],
): { cursor: string; claude: string } | null {
  if (mcpFilter.length === 0) return null;

  const sourcePath = join(repoRoot, 'mcp', 'configs', 'mcp.dev.json');
  const servers = readSourceServers(sourcePath);

  if (Object.keys(servers).length === 0 && !mcpFilter.includes('*')) {
    return null;
  }

  const filtered =
    mcpFilter.includes('*')
      ? servers
      : Object.fromEntries(
          Object.entries(servers).filter(([k]) => mcpFilter.includes(k)),
        );

  const cursorTarget = join(repoRoot, '.cursor', 'mcp.json');
  const claudeTarget = join(repoRoot, '.mcp.json');

  mergeIntoTarget(cursorTarget, filtered);
  mergeIntoTarget(claudeTarget, filtered);

  return { cursor: cursorTarget, claude: claudeTarget };
}
