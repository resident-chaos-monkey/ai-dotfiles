import { describe, it, expect, beforeEach } from 'vitest';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { syncMcp } from '../src/core/mcp.js';

describe('syncMcp', () => {
  let tmp: string;

  beforeEach(() => {
    tmp = join(tmpdir(), `mcp-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    mkdirSync(tmp, { recursive: true });
  });

  it('writes mcpServers from source to both targets', () => {
    const sourceDir = join(tmp, 'agent', 'mcp');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(
      join(sourceDir, 'mcp.dev.json'),
      JSON.stringify({
        servers: { myServer: { command: 'npx', args: ['my-mcp'] } },
      }),
    );

    syncMcp(tmp, ['*']);

    const cursorMcp = JSON.parse(
      readFileSync(join(tmp, '.cursor', 'mcp.json'), 'utf-8'),
    );
    const claudeMcp = JSON.parse(
      readFileSync(join(tmp, '.mcp.json'), 'utf-8'),
    );
    expect(cursorMcp.mcpServers.myServer).toBeDefined();
    expect(claudeMcp.mcpServers.myServer).toBeDefined();
  });

  it('preserves existing entries in target file', () => {
    const sourceDir = join(tmp, 'agent', 'mcp');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(
      join(sourceDir, 'mcp.dev.json'),
      JSON.stringify({ servers: { newServer: { command: 'node' } } }),
    );

    // Pre-populate target with existing entry
    mkdirSync(join(tmp, '.cursor'), { recursive: true });
    writeFileSync(
      join(tmp, '.cursor', 'mcp.json'),
      JSON.stringify({ mcpServers: { existingServer: { command: 'python' } } }),
    );

    syncMcp(tmp, ['*']);

    const cursorMcp = JSON.parse(
      readFileSync(join(tmp, '.cursor', 'mcp.json'), 'utf-8'),
    );
    expect(cursorMcp.mcpServers.existingServer).toBeDefined();
    expect(cursorMcp.mcpServers.newServer).toBeDefined();
  });

  it('refuses to overwrite a target file that is not valid JSON', () => {
    const sourceDir = join(tmp, 'agent', 'mcp');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(join(sourceDir, 'mcp.dev.json'), JSON.stringify({ servers: { s: { command: 'x' } } }));
    mkdirSync(join(tmp, '.cursor'), { recursive: true });
    writeFileSync(join(tmp, '.cursor', 'mcp.json'), '{ not json');

    expect(() => syncMcp(tmp, ['*'])).toThrow(/not valid JSON/);
    expect(readFileSync(join(tmp, '.cursor', 'mcp.json'), 'utf-8')).toBe('{ not json');
  });

  it('returns null when filter is empty', () => {
    const result = syncMcp(tmp, []);
    expect(result).toBeNull();
  });

  it('handles missing mcp.dev.json gracefully (no servers)', () => {
    // No source file — should write empty mcpServers
    syncMcp(tmp, ['*']);
    const cursorMcp = JSON.parse(
      readFileSync(join(tmp, '.cursor', 'mcp.json'), 'utf-8'),
    );
    expect(cursorMcp.mcpServers).toEqual({});
  });
});
