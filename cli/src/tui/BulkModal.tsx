import React from 'react';
import { Box, Text } from 'ink';
import type { BulkScope, BulkAction } from './App.js';

interface Props {
  step: 'scope' | 'action';
  scopeOptions: BulkScope[];
  scopeLabels: Record<BulkScope, string>;
  scopeIdx: number;
  actionOptions: BulkAction[];
  actionLabels: Record<BulkAction, string>;
  actionIdx: number;
}

export function BulkModal({ step, scopeOptions, scopeLabels, scopeIdx, actionOptions, actionLabels, actionIdx }: Props) {
  const scopeColor = (s: BulkScope) => s.startsWith('cursor') ? 'cyan' : 'magenta';

  return (
    <Box marginTop={1} flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={2} paddingY={0}>
      <Text bold color="yellow">Bulk select</Text>
      {step === 'scope' && (
        <Box flexDirection="column" marginTop={0}>
          <Text color="gray">Choose scope  (↑/↓ navigate, Enter confirm, Esc cancel)</Text>
          {scopeOptions.map((s, i) => (
            <Box key={s}>
              <Text color={i === scopeIdx ? 'yellow' : 'gray'}>{i === scopeIdx ? '▶ ' : '  '}</Text>
              <Text color={scopeColor(s)}>{scopeLabels[s]}</Text>
            </Box>
          ))}
        </Box>
      )}
      {step === 'action' && (
        <Box flexDirection="column" marginTop={0}>
          <Text color="gray">Choose action  (↑/↓ navigate, Enter apply, Esc back)</Text>
          {actionOptions.map((a, i) => (
            <Box key={a}>
              <Text color={i === actionIdx ? 'yellow' : 'gray'}>{i === actionIdx ? '▶ ' : '  '}</Text>
              <Text>{actionLabels[a]}</Text>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
