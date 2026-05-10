export const AUTO_GEN_HEADER =
  '<!-- AUTO-GENERATED — do not edit by hand.\n' +
  '     Source of truth: agent/ directory. Run `make sync-agents` to regenerate. -->';

export function wrapWithHeader(content: string): string {
  return `${AUTO_GEN_HEADER}\n\n${content.trimStart()}`;
}

export function hasAutoGenHeader(content: string): boolean {
  return content.includes('AUTO-GENERATED');
}
