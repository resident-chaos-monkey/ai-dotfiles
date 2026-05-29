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

function Dot({ checked, color }: { checked: boolean; color: string }) {
  return <Text color={checked ? color : 'gray'}>{checked ? '●' : '○'}</Text>;
}

export function ItemRow({ item, sel, focused }: Props) {
  const label = item.id.length > 22 ? item.id.slice(0, 21) + '…' : item.id;

  return (
    <Box>
      <Text color={focused ? 'cyan' : undefined}>
        {focused ? '▶ ' : '  '}
      </Text>
      <Box width={24}>
        <Text color={focused ? 'cyan' : undefined}>{label}</Text>
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.cursorW} color="cyan" />
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.cursorU} color="cyan" />
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.claudeW} color="magenta" />
      </Box>
      <Box width={10} justifyContent="center">
        <Dot checked={sel.claudeU} color="magenta" />
      </Box>
    </Box>
  );
}
