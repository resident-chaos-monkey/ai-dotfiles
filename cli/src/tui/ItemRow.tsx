import React from 'react';
import { Box, Text } from 'ink';
import type { CatalogItem } from '../types.js';

interface RowSelection {
  cursor: boolean;
  claude: boolean;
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
  const isRule = item.type === 'rule';
  const label = item.id.length > 28 ? item.id.slice(0, 27) + '…' : item.id;

  return (
    <Box>
      <Text color={focused ? 'cyan' : undefined}>
        {focused ? '▶ ' : '  '}
      </Text>
      <Box width={30}>
        <Text color={focused ? 'cyan' : undefined}>{label}</Text>
      </Box>
      <Box width={8} justifyContent="center">
        <Checkbox checked={sel.cursor} />
      </Box>
      <Box width={8} justifyContent="center">
        <Checkbox checked={sel.claude} disabled={isRule} />
      </Box>
    </Box>
  );
}
