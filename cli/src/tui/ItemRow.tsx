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

function Checkbox({ checked, disabled }: { checked: boolean; disabled?: boolean }) {
  if (disabled) return <Text color="gray">[-]</Text>;
  return <Text color={checked ? 'green' : 'white'}>{checked ? '[x]' : '[ ]'}</Text>;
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
      <Box width={8} justifyContent="center">
        <Checkbox checked={sel.cursorW} />
      </Box>
      <Box width={8} justifyContent="center">
        <Checkbox checked={sel.cursorU} />
      </Box>
      <Box width={8} justifyContent="center">
        <Checkbox checked={sel.claudeW} />
      </Box>
      <Box width={8} justifyContent="center">
        <Checkbox checked={sel.claudeU} />
      </Box>
    </Box>
  );
}
