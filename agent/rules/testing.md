---
title: Testing conventions
name: testing
type: rule
compatible_tools: [cursor, claude]
description: Test runner conventions for Python (pytest) and TypeScript CLI (vitest)
globs:
  - "tests/**"
  - "cli/tests/**"
  - "agent/skills/skill-creator/scripts/**"
---

# Testing conventions

## Python — pytest

- Tests live under `tests/`. Run `make test` for the full suite.
- Run a single test or node: `make test TEST=tests/path/test_foo.py::test_bar`.
- `PYTHONPATH` is set to repo root by `scripts/test.sh` — do not add `sys.path` hacks in test files.
- Exit code 5 from pytest means "no tests collected" — this is expected in the empty baseline and treated as success by `scripts/test.sh`.

## TypeScript CLI — vitest

- CLI tests live under `cli/`. Run with `cd cli && pnpm test` (single run) or `pnpm test:watch` (watch mode).
- Do not add Python tests for TypeScript code or vice versa.

## When to add tests

Add tests when behaviour is non-trivial or has previously broken. Do not add tests for thin wrappers, generated files, or trivial pass-throughs. Always explain if you skip testing a behaviour change.
