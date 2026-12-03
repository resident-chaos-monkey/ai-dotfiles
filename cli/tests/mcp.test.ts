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

  it('writes mcpServers from source to every target given', () => {
    const sourceDir = join(tmp, 'agent', 'mcp');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(
      join(sourceDir, 'mcp.dev.json'),
      JSON.stringify({
        servers: { myServer: { command: 'npx', args: ['my-mcp'] } },
      }),
    );

    syncMcp(tmp, ['*'], [join(tmp, '.cursor', 'mcp.json'), join(tmp, '.mcp.json')]);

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

    syncMcp(tmp, ['*'], [join(tmp, '.cursor', 'mcp.json'), join(tmp, '.mcp.json')]);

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

    expect(() => syncMcp(tmp, ['*'], [join(tmp, '.cursor', 'mcp.json')])).toThrow(/not valid JSON/);
    expect(readFileSync(join(tmp, '.cursor', 'mcp.json'), 'utf-8')).toBe('{ not json');
  });

  it('returns null when filter is empty', () => {
    const result = syncMcp(tmp, [], [join(tmp, '.mcp.json')]);
    expect(result).toBeNull();
  });

  it('writes no files when there are no servers to merge', () => {
    // No source file, so "*" matches nothing
    expect(syncMcp(tmp, ['*'], [join(tmp, '.cursor', 'mcp.json'), join(tmp, '.mcp.json')])).toBeNull();
    expect(existsSync(join(tmp, '.cursor', 'mcp.json'))).toBe(false);
    expect(existsSync(join(tmp, '.mcp.json'))).toBe(false);
  });

  it('leaves an existing target untouched when the filter matches no server', () => {
    const sourceDir = join(tmp, 'agent', 'mcp');
    mkdirSync(sourceDir, { recursive: true });
    writeFileSync(join(sourceDir, 'mcp.dev.json'), JSON.stringify({ servers: { a: { command: 'x' } } }));
    writeFileSync(join(tmp, '.mcp.json'), '{"mcpServers":{"mine":{}}}');

    expect(syncMcp(tmp, ['other'], [join(tmp, '.mcp.json')])).toBeNull();
    expect(readFileSync(join(tmp, '.mcp.json'), 'utf-8')).toBe('{"mcpServers":{"mine":{}}}');
  });
});
