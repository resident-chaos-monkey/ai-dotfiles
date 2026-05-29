import React from 'react';
import { Box, Text } from 'ink';
import type { CatalogItem } from '../types.js';
import type { RowSelection } from './ItemRow.js';

interface Props {
  focusedItem?: CatalogItem;
  selection: Map<string, RowSelection>;
  totalItems: number;
}

const TYPE_COLOR: Record<string, string> = { rule: 'yellow', command: 'green', skill: 'blue' };

export function InfoPanel({ focusedItem, selection, totalItems }: Props) {
  let cW = 0, cU = 0, lW = 0, lU = 0;
  for (const s of selection.values()) {
    if (s.cursorW) cW++;
    if (s.cursorU) cU++;
    if (s.claudeW) lW++;
    if (s.claudeU) lU++;
  }

  return (
    <Box marginTop={1} flexDirection="column" borderStyle="single" borderColor="gray" paddingX={1}>
      <Box gap={3}>
        <Box gap={1}>
          <Text color="gray">cursor:</Text>
          <Text color="cyan">ws {cW}</Text>
          <Text color="cyan">usr {cU}</Text>
        </Box>
        <Box gap={1}>
          <Text color="gray">claude:</Text>
          <Text color="magenta">ws {lW}</Text>
          <Text color="magenta">usr {lU}</Text>
        </Box>
        <Text color="gray">of {totalItems} items</Text>
      </Box>
      {focusedItem && (
        <Box gap={1} marginTop={0}>
          <Text color={TYPE_COLOR[focusedItem.type] ?? 'white'} bold>[{focusedItem.type}]</Text>
          <Text color="gray">{focusedItem.description ?? 'no description'}</Text>
        </Box>
      )}
    </Box>
  );
}
