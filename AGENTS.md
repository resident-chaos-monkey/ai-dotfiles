# AGENTS

Project-level guidance for coding agents working in this repository.

> **If you are a human**, see `README.md`.

## First Files to Read

1. `docs/project-brief.md` — goal, success criteria, non-goals
2. `docs/architecture.md` — system boundaries and agent loop
3. `docs/conventions.md` — naming, versioning, testing expectations
4. `agent/priming/system.md` — global behaviour and safety policy
5. `agent/priming/developer.md` — coding and workflow instructions

## Key Commands

| Task                      | Command                              |
|---------------------------|--------------------------------------|
| Build context bundle      | `make sync-context`                  |
| Validate required files   | `make validate-context`              |
| Run tests                 | `make test`                          |
| Lint                      | `make lint`                          |
| New project from baseline | `make new NAME=../your-project-name` |

## Module Boundaries

- `agent/` — behaviour config: prompts, rules, skills, evals (no runtime side effects)
- `src/` — runtime code: core logic, orchestration, tools, memory
- `mcp/` — MCP server configs and adapters
- `output/` — generated artefacts only; never source-control run output
- `docs/` — stable reference docs for humans and agents

## Constraints

- Keep changes scoped and reversible.
- Respect module boundaries above.
- Add/update tests and evals for behaviour changes.
- Store all prompts and rules as versioned files — never as inline string literals.
- Run `make lint && make test` before declaring a task done.

## Context Bundle

- Manifest: `configs/context-manifest.txt`
- Build:    `make sync-context` → writes `output/context/agent-context.md`
- Validate: `make validate-context`
