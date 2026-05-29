---
title: Code conventions
name: code-conventions
type: rule
compatible_tools: [cursor, claude]
description: Naming, module structure, and secret-handling conventions for this repo
globs:
  - "**/*.py"
  - "**/*.ts"
  - "**/*.tsx"
---

# Code conventions

## Naming

| Thing | Convention | Example |
|---|---|---|
| Files and folders | `kebab-case` | `extract-entities.md`, `agent/skills/web-search/` |
| Python modules | `snake_case` | `memory_store.py` |
| TypeScript modules | `camelCase` | `memoryStore.ts` |
| Environment variables | `UPPER_SNAKE_CASE` | `OPENAI_API_KEY` |
| Eval datasets | `kebab-case` + date suffix | `extract-entities-2025-04.jsonl` |

## No inline prompts

All prompt strings must live as versioned files — never as string literals embedded in application code. Check `docs/conventions.md` for where this project stores prompts.

## Secrets

Use `.env` for secrets (never committed). Use `.env.example` for schema (always committed). Do not hardcode credentials anywhere.

## Programming style

**Prefer functional approaches for data transformation and pure logic:**
- Write pure functions with no side effects where possible — same inputs always produce the same outputs.
- Do not mutate arguments or shared state; return new values instead.
- Prefer `map`, `filter`, and comprehensions over imperative loops when the intent is clearer.

**Use OOP where it best models the domain:**
- Reach for classes when you have cohesive state + behaviour (e.g. a tool runner, a retry policy, a stateful pipeline stage).
- Avoid classes that are just namespaces for static methods — use modules/functions instead.

**Code structure:**
- One responsibility per function, class, and module. If a function needs a comment to explain what it does, split it.
- Keep functions short enough to read without scrolling. Extract when a block has a name that would clarify intent.
- Prefer explicit over implicit: name things for what they do, not what they are.
- No dead code — remove unused functions, imports, and variables rather than commenting them out.

## Lint and format

Check `pyproject.toml` for the project's linter and formatter config (typically ruff for Python). Check `tsconfig.json` for TypeScript compiler settings. Do not downgrade strictness settings already in place.
