#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

REQUIRED=(
  "AGENTS.md"
  "docs/project-brief.md"
  "docs/architecture.md"
  "docs/conventions.md"
  "agent/priming/system.md"
  "agent/priming/developer.md"
  "configs/context-manifest.txt"
)

MISSING=0

echo "Validating required context files..."

for f in "${REQUIRED[@]}"; do
  if [ ! -f "$ROOT/$f" ]; then
    echo "  MISSING: $f"
    MISSING=$((MISSING + 1))
  else
    echo "  OK:      $f"
  fi
done

echo ""

if [ $MISSING -gt 0 ]; then
  echo "Error: $MISSING required file(s) missing. Fill them in before running make sync-context."
  exit 1
else
  echo "All required context files present."
fi
