import React from 'react';
import { Box, Text } from 'ink';

export function HelpBar({ bulkActive }: { bulkActive?: boolean }) {
  return (
    <Box marginTop={1} flexDirection="column" borderStyle="single" borderColor="gray" paddingX={1}>
      <Box gap={2}>
        <Text color="gray">↑/↓  navigate</Text>
        <Text color="cyan">c  cursor workspace</Text>
        <Text color="cyan">C  cursor user</Text>
        <Text color="magenta">l  claude workspace</Text>
        <Text color="magenta">L  claude user</Text>
      </Box>
      <Box gap={2}>
        <Text color="gray">Space  cycle all</Text>
        <Text color={bulkActive ? 'yellow' : 'gray'}>b  bulk select</Text>
        <Text color="green">s  save + sync</Text>
        <Text color="gray">q  quit</Text>
      </Box>
    </Box>
  );
}
