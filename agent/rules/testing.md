---
title: Testing conventions
name: testing
type: rule
compatible_tools: [grok, claude]
description: How to find, run, write, and fix tests in any project — use the project's own runner, never weaken tests to pass
---

# Testing conventions

## Find the project's test setup first

Before you write or run tests, check:
- `Makefile`, `package.json` scripts, `justfile`, or CI config (`.github/workflows/`) for the canonical test commands
- `pyproject.toml`, `pytest.ini`, or `setup.cfg` for Python test config (paths, markers, fixtures)
- `vitest.config.*`, `jest.config.*`, or `playwright.config.*` for JavaScript and TypeScript

Do not guess test paths or file names. Read the config and look at the existing tests.

## Running tests

- Use the command the project defines (for example `make test` or `pnpm test`). For a targeted run, pass the test path or node to that same command. Wrapper scripts often set up the environment, so calling the runner directly can give false failures.
- While you work, run the targeted tests that cover what you changed.
- Before you say a task is done, run the full suite (or the scope the repo's instructions require) and report the result.
- If a test was already failing before your change, say so. Do not fix it silently and do not hide it.

## When a test fails

- Assume the code is wrong before you assume the test is wrong. Read the assertion and the failure output in full.
- Never delete, skip, `xfail`, or loosen a test, and never add retries or longer timeouts, just to get a green result. If you believe the test itself is wrong, say why and ask before you change it.
- Do not special-case test inputs in production code.

## Writing tests

- For a bug fix, write a test that fails without the fix first. This proves the test catches the bug.
- Test behaviour through the public interface, not private helpers or internal call order. Tests that are coupled to implementation break on every refactor and catch little.
- Assert specific values. `assert result` or `toBeTruthy()` passes for almost anything.
- Keep tests deterministic: no real network, no `sleep`, no dependence on wall-clock time or test order. Control time and randomness explicitly.
- Mock only at boundaries you do not own (network, external services, the clock). Mocking your own code tests the mocks.
- Follow the style, fixtures, and helpers in the existing tests.

## When to add tests

Add tests when the behaviour is non-trivial or has broken before. Do not add tests for thin wrappers, generated files, or trivial pass-throughs. If you change behaviour without adding a test, say why.

## Mixed-language repos

Each language uses its own runner. Do not test TypeScript code from Python, or the reverse, unless the repo already does.
