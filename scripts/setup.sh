#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ -d "${ROOT}/.venv" ] && ! "${ROOT}/.venv/bin/python" -c "import sys" 2>/dev/null; then
  echo "Removing broken virtualenv (stale interpreter path)..."
  rm -rf "${ROOT}/.venv"
fi

if [ ! -d "${ROOT}/.venv" ]; then
  python3 -m venv "${ROOT}/.venv"
fi

"${ROOT}/.venv/bin/pip" install -e "${ROOT}[dev]"
echo "Setup complete: virtualenv at ${ROOT}/.venv (dev dependencies installed)."

