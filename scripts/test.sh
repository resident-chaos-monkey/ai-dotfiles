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

set +e
"${PY}" -m pytest tests "$@"
status=$?
# pytest exit code 5 = "no tests collected" — fine for an empty baseline.
if [ "$status" -eq 5 ]; then
  echo "No tests collected."
  exit 0
fi
exit "$status"

