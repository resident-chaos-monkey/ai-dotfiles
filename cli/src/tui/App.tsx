import React, { useMemo, useState } from 'react';
import { Box, Text, useInput, useApp } from 'ink';
import { join } from 'path';
import { scanAll } from '../core/catalog.js';
import { readState, writeState } from '../core/state.js';
import { runSync } from '../commands/sync.js';
import { ItemRow } from './ItemRow.js';
import { HelpBar } from './HelpBar.js';
import type { CatalogItem, AgentSyncState } from '../types.js';

export interface RowSelection {
  cursor: boolean;
  claude: boolean;
}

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
  const cursorRules = new Set(state?.cursor?.rules ?? []);
  const cursorCommands = new Set(state?.cursor?.commands ?? []);
  const cursorSkills = new Set(state?.cursor?.skills ?? []);
  const claudeRules = new Set(state?.claude?.rules ?? []);
  const claudeCommands = new Set(state?.claude?.commands ?? []);
  const claudeSkills = new Set(state?.claude?.skills ?? []);

  for (const item of items) {
    let cursor = false;
    let claude = false;
    if (item.type === 'rule') {
      cursor = cursorRules.has(item.id);
      claude = claudeRules.has(item.id);
    } else if (item.type === 'command') {
      cursor = cursorCommands.has(item.id);
      claude = claudeCommands.has(item.id);
    } else {
      cursor = cursorSkills.has(item.id);
      claude = claudeSkills.has(item.id);
    }
    sel.set(item.id, { cursor, claude });
  }
  return sel;
}

function selectionToState(
  items: CatalogItem[],
  sel: SelectionMap,
  original: AgentSyncState | null,
): AgentSyncState {
  const cursorRules: string[] = [];
  const cursorCommands: string[] = [];
  const cursorSkills: string[] = [];
  const claudeRules: string[] = [];
  const claudeCommands: string[] = [];
  const claudeSkills: string[] = [];

  for (const item of items) {
    const s = sel.get(item.id) ?? { cursor: false, claude: false };
    if (item.type === 'rule') {
      if (s.cursor) cursorRules.push(item.id);
      if (s.claude) claudeRules.push(item.id);
    } else if (item.type === 'command') {
      if (s.cursor) cursorCommands.push(item.id);
      if (s.claude) claudeCommands.push(item.id);
    } else {
      if (s.cursor) cursorSkills.push(item.id);
      if (s.claude) claudeSkills.push(item.id);
    }
  }

  return {
    version: 1,
    cursor: {
      rules: cursorRules,
      commands: cursorCommands,
      skills: cursorSkills,
      mcp: original?.cursor?.mcp ?? [],
    },
    claude: {
      rules: claudeRules,
      commands: claudeCommands,
      skills: claudeSkills,
      mcp: original?.claude?.mcp ?? [],
    },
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

export function App({ repoRoot }: { repoRoot: string }) {
  const items = useMemo(() => scanAll(join(repoRoot, 'agent')), [repoRoot]);
  const originalState = useMemo(() => readState(repoRoot), [repoRoot]);
  const [selection, setSelection] = useState<SelectionMap>(() =>
    buildInitialSelection(items, originalState),
  );
  const groups = useMemo(() => groupItems(items), [items]);
  const flatRows = useMemo(() => buildFlatRows(groups), [groups]);
  const navIdx = useMemo(() => navigableIndices(flatRows), [flatRows]);
  const [focusPos, setFocusPos] = useState(0); // index into navIdx
  const [status, setStatus] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { exit } = useApp();

  const focusedRowIdx = navIdx[focusPos] ?? -1;
  const focusedItem = focusedRowIdx >= 0 ? flatRows[focusedRowIdx].item : undefined;

  function toggle(id: string, field: 'cursor' | 'claude') {
    setSelection((prev) => {
      const next = new Map(prev);
      const cur = next.get(id) ?? { cursor: false, claude: false };
      next.set(id, { ...cur, [field]: !cur[field] });
      return next;
    });
  }

  function toggleBoth(id: string, _type: ArtifactType) {
    setSelection((prev) => {
      const next = new Map(prev);
      const cur = next.get(id) ?? { cursor: false, claude: false };
      const newVal = !cur.cursor;
      next.set(id, { cursor: newVal, claude: newVal });
      return next;
    });
  }

  function save() {
    const newState = selectionToState(items, selection, originalState);
    writeState(repoRoot, newState);
    const result = runSync({ repoRoot, check: false });
    const total =
      result.created.length + result.updated.length + result.unchanged.length;
    const changed = result.created.length + result.updated.length;
    const msg =
      result.errors.length > 0
        ? `Saved. Sync errors: ${result.errors.join(', ')}`
        : `Saved. Synced ${total} files (${changed} changed).`;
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
      toggle(focusedItem.id, 'cursor');
    } else if (input === 'l' && focusedItem) {
      toggle(focusedItem.id, 'claude');
    } else if (input === ' ' && focusedItem) {
      toggleBoth(focusedItem.id, focusedItem.type as ArtifactType);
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

      <Box marginBottom={1}>
        <Box width={32} />
        <Box width={8} justifyContent="center">
          <Text bold>Cursor</Text>
        </Box>
        <Box width={8} justifyContent="center">
          <Text bold>Claude</Text>
        </Box>
      </Box>

      {flatRows.map((row, i) => {
        if (row.kind === 'header') {
          return (
            <Box key={`h-${row.label}`} marginTop={1}>
              <Text bold color="yellow">
                {row.label}
              </Text>
            </Box>
          );
        }
        const item = row.item!;
        const sel = selection.get(item.id) ?? { cursor: false, claude: false };
        const isFocused = i === focusedRowIdx;
        return (
          <ItemRow key={item.id} item={item} sel={sel} focused={isFocused} />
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
