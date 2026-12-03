---
title: Code conventions
name: code-conventions
type: rule
compatible_tools: [grok, claude]
description: Default code style for any language — follow the repo's existing conventions first, use these where it has none
---

# Code conventions

## The repo's conventions come first

Before you write code, look at how the surrounding code is written and follow it. Check the lint, format, and compiler config (`pyproject.toml`, `ruff.toml`, `tsconfig.json`, `.eslintrc*`, `biome.json`, `.editorconfig`, `go.mod`, `Cargo.toml`). Consistency inside a repo matters more than any default on this page. The defaults below apply only where the repo has no convention of its own.

Never lower strictness settings that are already in place.

## Default naming

| Thing | Default | Example |
|---|---|---|
| Files and folders (non-code) | `kebab-case` | `extract-entities.md` |
| Python modules | `snake_case` | `memory_store.py` |
| TypeScript / JavaScript modules | `kebab-case` | `memory-store.ts` |
| Environment variables | `UPPER_SNAKE_CASE` | `API_BASE_URL` |

Name things for what they do. A reader should be able to guess what a function returns from its name.

## Structure

- Give each function, class, and module one responsibility. Extract a block when a name for it would make the code clearer, not to meet a line count. Three similar lines are often better than a premature abstraction.
- Prefer pure functions for data transformation and logic. Do not mutate arguments or shared state; return new values. Pure code is easier to test and to reason about.
- Use a class when there is real state and behaviour that belong together, such as a client, a retry policy, or a stateful pipeline stage. Do not write classes that only hold static methods; use a module of functions.
- Prefer clear control flow over clever code. Use early returns instead of deep nesting.
- Remove dead code (unused functions, imports, and variables). Do not comment it out; version control keeps the history.

## Types

- In typed languages, keep types precise. Do not use `any`, unchecked casts, or `# type: ignore` to make an error go away. Fix the type, or explain in a comment why the escape hatch is needed.
- Validate untrusted input (user input, network responses, files, environment variables) at the boundary, and use typed values inside.

## Errors

- Let errors propagate unless you can handle them in a useful way at that level. Catch the narrowest exception type that you expect.
- Error messages must say what failed and include the values that help to debug it, but never secrets.
- Do not return `null`, `None`, or an empty value to signal failure when the language has a clear error mechanism.

## Security

- Keep secrets in `.env` or a secret manager, never in code. Commit a `.env.example` with names and no values.
- Use parameterised queries, not string-built SQL. Do not pass user input to a shell, `eval`, or a template without escaping it.
- Do not log secrets, tokens, or personal data.

## Dependencies

- Do not add a dependency for something the standard library or an existing dependency already does. Ask before you add one. Each dependency adds supply-chain risk and upgrade work.
- Use the project's package manager and lockfile. Do not mix package managers.
