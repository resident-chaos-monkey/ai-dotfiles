import React from 'react';
import { Box, Text } from 'ink';
import type { CatalogItem } from '../types.js';

export interface RowSelection {
  cursorW: boolean;
  cursorU: boolean;
  claudeW: boolean;
  claudeU: boolean;
}

interface Props {
  item: CatalogItem;
  sel: RowSelection;
  focused: boolean;
}

function Dot({ checked, color, dimmed }: { checked: boolean; color: string; dimmed: boolean }) {
  if (dimmed) return <Text color="gray" dimColor>–</Text>;
  return <Text color={checked ? color : 'gray'}>{checked ? '●' : '○'}</Text>;
}

export function ItemRow({ item, sel, focused }: Props) {
  const label = item.id.length > 22 ? item.id.slice(0, 21) + '…' : item.id;
  const hasCursor = item.compatibleTools.length === 0 || item.compatibleTools.includes('cursor');
  const hasClaude = item.compatibleTools.length === 0 || item.compatibleTools.includes('claude');

  return (
    <Box>
      <Text color={focused ? 'cyan' : 'gray'}>{focused ? '▶ ' : '  '}</Text>
      <Box width={24}>
        <Text bold={focused} color={focused ? 'cyan' : undefined}>{label}</Text>
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.cursorW} color="cyan" dimmed={!hasCursor} />
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.cursorU} color="cyan" dimmed={!hasCursor} />
      </Box>
      <Text color="gray"> │ </Text>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.claudeW} color="magenta" dimmed={!hasClaude} />
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.claudeU} color="magenta" dimmed={!hasClaude} />
      </Box>
    </Box>
  );
}
