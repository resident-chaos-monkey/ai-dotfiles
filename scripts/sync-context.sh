#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MANIFEST="$ROOT/configs/context-manifest.txt"
OUTPUT="$ROOT/output/context/agent-context.md"
TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

if [ ! -f "$MANIFEST" ]; then
  echo "Error: manifest not found at $MANIFEST"
  exit 1
fi

mkdir -p "$(dirname "$OUTPUT")"

{
  echo "# Agent Context Bundle"
  echo ""
  echo "Generated: $TIMESTAMP"
  echo ""
  echo "Source manifest: \`configs/context-manifest.txt\`"
  echo ""

  while IFS= read -r line || [ -n "$line" ]; do
    [[ "$line" =~ ^#.*$ || -z "$line" ]] && continue

    FILE="$ROOT/$line"

    echo "---"
    echo ""
    echo "## $line"
    echo ""

    if [ ! -f "$FILE" ]; then
      echo "> WARNING: file not found — \`$line\`"
      echo ""
      continue
    fi

    echo '```'
    cat "$FILE"
    echo '```'
    echo ""
  done < "$MANIFEST"
} > "$OUTPUT"

echo "Context bundle written to: output/context/agent-context.md"
