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

mkdir -p "$(dirname "$TARGET_PATH")"
cp -R "$SOURCE_ROOT" "$TARGET_PATH"

# Safety: if the baseline itself is in git, do not copy nested git metadata.
rm -rf "$TARGET_PATH/.git"

PROJECT_NAME="$(basename "$TARGET_PATH")"

if [ -f "$TARGET_PATH/.env.example" ]; then
  sed -i '' "s/^PROJECT_NAME=.*/PROJECT_NAME=$PROJECT_NAME/" "$TARGET_PATH/.env.example"
fi

echo "Created project baseline at: $TARGET_PATH"
echo "Next steps:"
echo "  1) cd \"$TARGET_PATH\""
echo "  2) cp .env.example .env"
echo "  3) Update agent priming, skills, and MCP configs"

