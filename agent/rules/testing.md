---
title: Testing conventions
name: testing
type: rule
compatible_tools: [cursor, claude]
description: Test runner conventions — check the project's own config for framework and paths
globs:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/*_test.py"
  - "**/*.test.py"
---

# Testing conventions

## Discover the project's test setup first

Before writing or running tests, check:
- `pyproject.toml` or `pytest.ini` for Python test config (paths, markers, `PYTHONPATH`)
- `vitest.config.ts` / `jest.config.*` for TypeScript test config
- `Makefile` or `package.json` scripts for the canonical test commands

Do not assume test paths (`tests/`, `__tests__/`, `spec/`) — read the config.

## Running tests

Use whatever command the project defines (e.g. `make test`, `pnpm test`, `pytest`). For targeted runs, pass the test path or node to the same command rather than invoking the runner directly, so env setup in the wrapper script is preserved.

**During a task**: run targeted tests covering only the files you changed.
**Before final merge**: run the full test suite for the module or repo.

## When to add tests

Add tests when behaviour is non-trivial or has previously broken. Do not add tests for thin wrappers, generated files, or trivial pass-throughs. Always explain if you skip testing a behaviour change.

## Mixed-language repos

Do not add Python tests for TypeScript code or vice versa. Each language uses its own runner; keep them separate.
