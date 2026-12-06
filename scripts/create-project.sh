#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "Usage: $0 <new-project-path>"
  echo "Example: $0 ../my_new_agent_project"
}

if [ "$#" -ne 1 ]; then
  usage
  exit 1
fi

SOURCE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_INPUT="$1"

if [[ "$TARGET_INPUT" = /* ]]; then
  TARGET_PATH="$TARGET_INPUT"
else
  TARGET_PATH="$(cd "$(pwd)" && pwd)/$TARGET_INPUT"
fi

if [ -e "$TARGET_PATH" ]; then
  echo "Error: target already exists: $TARGET_PATH"
  exit 1
fi

if ! git -C "$SOURCE_ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Error: baseline is not a git work tree: $SOURCE_ROOT"
  exit 1
fi

# Copy only git-tracked files, as they are in the working tree. This leaves out
# .git, machine-local files such as .env and .venv, dependencies and generated output.
mkdir -p "$TARGET_PATH"
git -C "$SOURCE_ROOT" ls-files -z \
  | (cd "$SOURCE_ROOT" && tar --null -T - -cf -) \
  | tar -xf - -C "$TARGET_PATH"

echo "Created project baseline at: $TARGET_PATH"
echo "Next steps:"
echo "  1) cd \"$TARGET_PATH\""
echo "  2) cp .env.example .env"
echo "  3) Update agent priming, skills, and MCP configs"

