#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

export PYTHONPATH="${ROOT}${PYTHONPATH:+:${PYTHONPATH}}"

if [ -x "${ROOT}/.venv/bin/python" ]; then
  PY="${ROOT}/.venv/bin/python"
else
  PY="python3"
fi

command -v shellcheck >/dev/null || { echo "shellcheck not found: brew install shellcheck" >&2; exit 1; }
shellcheck scripts/*.sh

"${PY}" -m ruff check tests
exec "${PY}" -m ruff format --check tests

