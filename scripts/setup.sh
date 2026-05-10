#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -d "${ROOT}/.venv" ]; then
  python3 -m venv "${ROOT}/.venv"
fi

"${ROOT}/.venv/bin/pip" install -r "${ROOT}/requirements-dev.txt"
echo "Setup complete: virtualenv at ${ROOT}/.venv (dev dependencies installed)."

