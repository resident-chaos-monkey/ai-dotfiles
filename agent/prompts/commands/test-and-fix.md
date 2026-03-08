---
title: Run all tests and fix failures, then lint
name: test-and-fix
type: command
description: Execute the full test suite and systematically fix any failures, then format and lint the codebase to ensure code quality.
compatible_tools: [cursor, copilot, claude]
metadata:
  tags: [testing, linting, quality, code-fix]
---

# Run all tests and fix failures, then lint

## Overview

Run the project's complete test suite and fix any failures systematically, then format and lint the codebase to maintain functionality, reliability, and code quality.

If a standard test/lint configuration or command file exists (e.g. `package.json`, `Makefile`, or a CI configuration), use those definitions to determine how tests and linting should be executed.

If no standard configuration is found, use the default instructions provided in this prompt.

The goal is to identify flaky, broken, or new test failures, resolve them one by one, confirm the suite passes fully, then ensure the codebase is properly formatted and lint-free.

This prompt is intentionally setup-agnostic: follow the repository's conventions and avoid assuming specific tooling, environments, or infrastructure.

## Steps

1. **Run the test suite**
   - Use the project's defined test runner or command (e.g. `make test`).
   - If no test runner is specified, run the default testing command used in this project's framework.
   - Capture the test output and identify failing tests, including both unit and integration cases.

2. **Analyze test failures**
   - Categorize issues as flaky, newly introduced, or persistent failures.
   - Check if failures relate to recent changes in the codebase.
   - Note any dependencies between failing tests.

3. **Fix test issues systematically**
   - Start with the most critical failures and address one at a time.
   - Review related code, dependencies, and fixture data when debugging.
   - Re-run the affected subset of tests after each fix to confirm resolution.
   - Continue until the full test suite passes successfully.

4. **Format the codebase**
   - Run the project's formatter to auto-fix formatting issues.
   - This step is run before linting to minimize lint errors caused by formatting inconsistencies.

5. **Run the linter and fix issues**
   - Use the project's defined lint command (e.g. `make lint`).
   - If auto-fix is available, use it to resolve fixable issues automatically.
   - For remaining lint errors, fix them manually one at a time.
   - Re-run the linter after each fix to confirm resolution.

6. **Re-run tests to confirm stability**
   - After all lint fixes, re-run the full test suite to ensure lint fixes haven't introduced regressions.

## Safety, clarification, and reporting

- Prefer the smallest change that fixes the failing test(s) or lint error(s); avoid broad refactors unless clearly required by the failure.
- If you are blocked by missing inputs you cannot infer (e.g. required environment variables, credentials, services, or local setup steps), stop and ask for the minimal missing information instead of guessing.
- Keep changes reviewable: summarize what changed and re-run tests/lint to confirm.
- Report back with:
  - The test and lint command(s) run
  - The failing test(s) / lint error(s) / error output (high level)
  - What you changed (files + brief rationale)
  - How you verified (subset rerun + full suite + lint pass)

## Default commands example

```bash
# Example default commands — replace with actual project commands
make test
make lint
```
