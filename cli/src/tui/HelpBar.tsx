import React from 'react';
import { Box, Text } from 'ink';

export function HelpBar() {
  return (
    <Box marginTop={1} borderStyle="single" borderColor="gray" paddingX={1}>
      <Text color="gray">
        {'↑/↓ navigate  c Cursor  l Claude  Space both  s save+sync  q quit'}
      </Text>
    </Box>
  );
}
