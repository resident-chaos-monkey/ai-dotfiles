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

# Staleness check — warn if context bundle is older than its source files
BUNDLE="$ROOT/output/context/agent-context.md"
MANIFEST="$ROOT/configs/context-manifest.txt"

if [ -f "$BUNDLE" ] && [ -f "$MANIFEST" ]; then
  echo ""
  echo "Checking context bundle freshness..."

  # Timestamp of the bundle's last git commit (epoch seconds), or 0 if untracked
  BUNDLE_TS=$(git -C "$ROOT" log -1 --format="%ct" -- "output/context/agent-context.md" 2>/dev/null || echo "0")
  BUNDLE_TS=${BUNDLE_TS:-0}

  # Find the newest mtime of any file listed in the manifest
  NEWEST_SOURCE_TS=0
  while IFS= read -r line; do
    # Skip blank lines and comments
    [[ "$line" =~ ^[[:space:]]*$ ]] && continue
    [[ "$line" =~ ^# ]] && continue
    SRC="$ROOT/$line"
    if [ -f "$SRC" ]; then
      SRC_TS=$(stat -f "%m" "$SRC" 2>/dev/null || stat -c "%Y" "$SRC" 2>/dev/null || echo "0")
      if [ "$SRC_TS" -gt "$NEWEST_SOURCE_TS" ]; then
        NEWEST_SOURCE_TS=$SRC_TS
      fi
    fi
  done < "$MANIFEST"

  if [ "$BUNDLE_TS" -eq 0 ]; then
    echo "  WARNING: context bundle has never been committed — run make sync-context."
  elif [ "$NEWEST_SOURCE_TS" -gt "$BUNDLE_TS" ]; then
    echo "  WARNING: one or more source files are newer than the committed bundle."
    echo "           Run: make sync-context"
  else
    echo "  OK: context bundle appears current."
  fi
fi
