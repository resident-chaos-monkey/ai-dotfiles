import React, { useMemo, useState } from 'react';
import { Box, Text, useInput, useApp } from 'ink';
import { join } from 'path';
import { scanAll } from '../core/catalog.js';
import { readState, writeState } from '../core/state.js';
import { runSync } from '../commands/sync.js';
import { ItemRow } from './ItemRow.js';
import { HelpBar } from './HelpBar.js';
import type { RowSelection } from './ItemRow.js';
import type { CatalogItem, AgentSyncState } from '../types.js';

type SelectionMap = Map<string, RowSelection>;

type ArtifactType = 'rule' | 'command' | 'skill';

const TYPE_ORDER: ArtifactType[] = ['rule', 'command', 'skill'];
const TYPE_LABEL: Record<ArtifactType, string> = {
  rule: 'RULES',
  command: 'COMMANDS',
  skill: 'SKILLS',
};

function buildInitialSelection(
  items: CatalogItem[],
  state: AgentSyncState | null,
): SelectionMap {
  const sel: SelectionMap = new Map();
  const cursorWRules = new Set(state?.cursor?.rules ?? []);
  const cursorWCommands = new Set(state?.cursor?.commands ?? []);
  const cursorWSkills = new Set(state?.cursor?.skills ?? []);
  const cursorURules = new Set(state?.['cursor-user']?.rules ?? []);
  const cursorUCommands = new Set(state?.['cursor-user']?.commands ?? []);
  const cursorUSkills = new Set(state?.['cursor-user']?.skills ?? []);
  const claudeWRules = new Set(state?.claude?.rules ?? []);
  const claudeWCommands = new Set(state?.claude?.commands ?? []);
  const claudeWSkills = new Set(state?.claude?.skills ?? []);
  const claudeURules = new Set(state?.['claude-user']?.rules ?? []);
  const claudeUCommands = new Set(state?.['claude-user']?.commands ?? []);
  const claudeUSkills = new Set(state?.['claude-user']?.skills ?? []);

  for (const item of items) {
    let cursorW = false, cursorU = false, claudeW = false, claudeU = false;
    if (item.type === 'rule') {
      cursorW = cursorWRules.has(item.id);
      cursorU = cursorURules.has(item.id);
      claudeW = claudeWRules.has(item.id);
      claudeU = claudeURules.has(item.id);
    } else if (item.type === 'command') {
      cursorW = cursorWCommands.has(item.id);
      cursorU = cursorUCommands.has(item.id);
      claudeW = claudeWCommands.has(item.id);
      claudeU = claudeUCommands.has(item.id);
    } else {
      cursorW = cursorWSkills.has(item.id);
      cursorU = cursorUSkills.has(item.id);
      claudeW = claudeWSkills.has(item.id);
      claudeU = claudeUSkills.has(item.id);
    }
    sel.set(item.id, { cursorW, cursorU, claudeW, claudeU });
  }
  return sel;
}

function selectionToState(
  items: CatalogItem[],
  sel: SelectionMap,
  original: AgentSyncState | null,
): AgentSyncState {
  const cursorWRules: string[] = [], cursorWCommands: string[] = [], cursorWSkills: string[] = [];
  const cursorURules: string[] = [], cursorUCommands: string[] = [], cursorUSkills: string[] = [];
  const claudeWRules: string[] = [], claudeWCommands: string[] = [], claudeWSkills: string[] = [];
  const claudeURules: string[] = [], claudeUCommands: string[] = [], claudeUSkills: string[] = [];

  for (const item of items) {
    const s = sel.get(item.id) ?? { cursorW: false, cursorU: false, claudeW: false, claudeU: false };
    if (item.type === 'rule') {
      if (s.cursorW) cursorWRules.push(item.id);
      if (s.cursorU) cursorURules.push(item.id);
      if (s.claudeW) claudeWRules.push(item.id);
      if (s.claudeU) claudeURules.push(item.id);
    } else if (item.type === 'command') {
      if (s.cursorW) cursorWCommands.push(item.id);
      if (s.cursorU) cursorUCommands.push(item.id);
      if (s.claudeW) claudeWCommands.push(item.id);
      if (s.claudeU) claudeUCommands.push(item.id);
    } else {
      if (s.cursorW) cursorWSkills.push(item.id);
      if (s.cursorU) cursorUSkills.push(item.id);
      if (s.claudeW) claudeWSkills.push(item.id);
      if (s.claudeU) claudeUSkills.push(item.id);
    }
  }

  return {
    version: 1,
    cursor: { rules: cursorWRules, commands: cursorWCommands, skills: cursorWSkills, mcp: original?.cursor?.mcp ?? [] },
    'cursor-user': { rules: cursorURules, commands: cursorUCommands, skills: cursorUSkills, mcp: original?.['cursor-user']?.mcp ?? [] },
    claude: { rules: claudeWRules, commands: claudeWCommands, skills: claudeWSkills, mcp: original?.claude?.mcp ?? [] },
    'claude-user': { rules: claudeURules, commands: claudeUCommands, skills: claudeUSkills, mcp: original?.['claude-user']?.mcp ?? [] },
  };
}

interface Group {
  type: ArtifactType;
  items: CatalogItem[];
}

function groupItems(items: CatalogItem[]): Group[] {
  const byType = new Map<ArtifactType, CatalogItem[]>();
  for (const t of TYPE_ORDER) byType.set(t, []);
  for (const item of items) {
    byType.get(item.type as ArtifactType)?.push(item);
  }
  return TYPE_ORDER.filter((t) => (byType.get(t)?.length ?? 0) > 0).map(
    (t) => ({ type: t, items: byType.get(t)! }),
  );
}

interface FlatRow {
  kind: 'header' | 'item';
  label?: string;
  item?: CatalogItem;
  itemIndex?: number;
}

function buildFlatRows(groups: Group[]): FlatRow[] {
  const rows: FlatRow[] = [];
  for (const g of groups) {
    rows.push({ kind: 'header', label: TYPE_LABEL[g.type] });
    for (const item of g.items) {
      rows.push({ kind: 'item', item, itemIndex: rows.length });
    }
  }
  return rows;
}

function navigableIndices(rows: FlatRow[]): number[] {
  return rows.flatMap((r, i) => (r.kind === 'item' ? [i] : []));
}

export function App({ configRoot, workspaceRoot }: { configRoot: string; workspaceRoot: string }) {
  const items = useMemo(() => scanAll(join(configRoot, 'agent')), [configRoot]);
  const originalState = useMemo(() => readState(configRoot), [configRoot]);
  const [selection, setSelection] = useState<SelectionMap>(() =>
    buildInitialSelection(items, originalState),
  );
  const groups = useMemo(() => groupItems(items), [items]);
  const flatRows = useMemo(() => buildFlatRows(groups), [groups]);
  const navIdx = useMemo(() => navigableIndices(flatRows), [flatRows]);
  const [focusPos, setFocusPos] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { exit } = useApp();

  const focusedRowIdx = navIdx[focusPos] ?? -1;
  const focusedItem = focusedRowIdx >= 0 ? flatRows[focusedRowIdx].item : undefined;

  function toggle(id: string, field: keyof RowSelection) {
    setSelection((prev) => {
      const next = new Map(prev);
      const cur = next.get(id) ?? { cursorW: false, cursorU: false, claudeW: false, claudeU: false };
      next.set(id, { ...cur, [field]: !cur[field] });
      return next;
    });
  }

  function toggleAll(id: string) {
    setSelection((prev) => {
      const next = new Map(prev);
      const cur = next.get(id) ?? { cursorW: false, cursorU: false, claudeW: false, claudeU: false };
      const newVal = !(cur.cursorW && cur.cursorU && cur.claudeW && cur.claudeU);
      next.set(id, { cursorW: newVal, cursorU: newVal, claudeW: newVal, claudeU: newVal });
      return next;
    });
  }

  function save() {
    const newState = selectionToState(items, selection, originalState);
    writeState(configRoot, newState);
    const result = runSync({ configRoot, workspaceRoot, check: false });
    const total = result.created.length + result.updated.length + result.unchanged.length;
    const changed = result.created.length + result.updated.length;
    const removed = result.removed.length;
    const msg =
      result.errors.length > 0
        ? `Saved. Sync errors: ${result.errors.join(', ')}`
        : `Saved. Synced ${total} files (${changed} changed${removed > 0 ? `, ${removed} removed` : ''}).`;
    setStatus(msg);
    setSaved(true);
    setTimeout(() => exit(), 1200);
  }

  useInput((input, key) => {
    if (saved) return;

    if (key.upArrow) {
      setFocusPos((p) => Math.max(0, p - 1));
    } else if (key.downArrow) {
      setFocusPos((p) => Math.min(navIdx.length - 1, p + 1));
    } else if (input === 'c' && focusedItem) {
      toggle(focusedItem.id, 'cursorW');
    } else if (input === 'C' && focusedItem) {
      toggle(focusedItem.id, 'cursorU');
    } else if (input === 'l' && focusedItem) {
      toggle(focusedItem.id, 'claudeW');
    } else if (input === 'L' && focusedItem) {
      toggle(focusedItem.id, 'claudeU');
    } else if (input === ' ' && focusedItem) {
      toggleAll(focusedItem.id);
    } else if (input === 's') {
      save();
    } else if (input === 'q' || key.escape) {
      exit();
    }
  });

  return (
    <Box flexDirection="column" padding={1}>
      <Box marginBottom={1}>
        <Text bold>sync-agents</Text>
        <Text color="gray"> — interactive selection</Text>
      </Box>

      <Box>
        <Box width={26} />
        <Box width={20} justifyContent="center"><Text bold color="cyan">CURSOR</Text></Box>
        <Box width={20} justifyContent="center"><Text bold color="magenta">CLAUDE</Text></Box>
      </Box>
      <Box marginBottom={1}>
        <Box width={26} />
        <Box width={10} justifyContent="center"><Text color="cyan">Workspace</Text></Box>
        <Box width={10} justifyContent="center"><Text color="cyan">User</Text></Box>
        <Box width={10} justifyContent="center"><Text color="magenta">Workspace</Text></Box>
        <Box width={10} justifyContent="center"><Text color="magenta">User</Text></Box>
      </Box>

      {flatRows.map((row, i) => {
        if (row.kind === 'header') {
          return (
            <Box key={`h-${row.label}`} marginTop={1}>
              <Text bold color="yellow">{row.label}</Text>
            </Box>
          );
        }
        const item = row.item!;
        const sel = selection.get(item.id) ?? { cursorW: false, cursorU: false, claudeW: false, claudeU: false };
        const isFocused = i === focusedRowIdx;
        return (
          <ItemRow key={`${item.type}:${item.id}`} item={item} sel={sel} focused={isFocused} />
        );
      })}

      <HelpBar />

      {status && (
        <Box marginTop={1}>
          <Text color="green">{status}</Text>
        </Box>
      )}
    </Box>
  );
}
