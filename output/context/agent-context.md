# Agent Context Bundle

Generated: 2026-03-08T04:03:27Z

Source manifest: `configs/context-manifest.txt`

---

## README.md

```
# AI Agent Project Baseline

Agent-agnostic starter workspace for building AI agent projects. Context, prompts, tools, and evals live in predictable locations so any coding agent can navigate and contribute without bespoke setup.

## Agent Context Files

This repo uses a three-layer context pattern that works across Cursor, Claude Code, GitHub Copilot, Amp, Windsurf, and other agents:

| File | Purpose | Scope |
|------|---------|-------|
| `AGENTS.md` | Module boundaries, key commands, constraints | All agents (universal standard) |
| `CLAUDE.md` | Claude Code–specific workflow overrides | Claude Code |
| `.cursor/rules/project.mdc` | Cursor-specific rules | Cursor |
| `output/context/agent-context.md` | Pre-built snapshot of all key docs | All agents (regenerate with `make sync-context`) |

**Start here if you are an agent:** Read `AGENTS.md`, then `docs/project-brief.md`.

## Repository Structure

```text
ai_agent_project_baseline/
├─ AGENTS.md                  ← agent instructions (read first)
├─ CLAUDE.md                  ← Claude Code overrides
├─ .cursor/rules/             ← Cursor rules
├─ docs/                      ← stable reference docs
│   ├─ project-brief.md       ← goal, success criteria, non-goals
│   ├─ architecture.md        ← system boundaries, agent loop
│   └─ conventions.md         ← naming, versioning, testing
├─ agent/
│   ├─ priming/               ← system + developer priming files
│   ├─ prompts/               ← versioned prompt templates
│   ├─ rules/                 ← persistent behavior rules
│   ├─ skills/                ← composable agent skills
│   └─ evals/                 ← datasets, graders, baselines
├─ src/                       ← runtime code
│   ├─ core/                  ← domain logic and contracts
│   ├─ orchestration/         ← agent loop
│   ├─ tools/                 ← tool adapters
│   └─ memory/                ← memory layer implementations
├─ mcp/                       ← MCP server configs and adapters
├─ configs/
│   └─ context-manifest.txt   ← source list for context bundle
├─ output/
│   └─ context/agent-context.md ← pre-built context snapshot
├─ scripts/                   ← setup, lint, test, sync-context
├─ tests/                     ← unit, integration, e2e
├─ data/                      ← fixtures and knowledge base
├─ observability/             ← tracing and monitoring config
├─ security/                  ← security policies
└─ logs/                      ← runtime logs (not committed)
```

## Quick Start (New Project)

```bash
# 1. Create a new project from this baseline
make new NAME=../my_new_agent_project

# 2. Enter the new project
cd ../my_new_agent_project

# 3. Copy and fill in environment variables
cp .env.example .env

# 4. Fill in these files first:
#    - docs/project-brief.md   (what the project does and why)
#    - agent/priming/system.md (global behavior policy)
#    - agent/priming/developer.md (coding standards)

# 5. Validate and build the context bundle
make validate-context
make sync-context
```

## Common Commands

| Command | Description |
|---------|-------------|
| `make help` | List all commands |
| `make new NAME=../project` | Create new project from baseline |
| `make setup` | Run setup script |
| `make validate-context` | Check required context files exist |
| `make sync-context` | Rebuild `output/context/agent-context.md` |
| `make lint` | Run linter |
| `make test` | Run tests |
| `make run` | Run agent |

## How the Context Bundle Works

`configs/context-manifest.txt` lists the source files that matter most for agents. Running `make sync-context` concatenates them into `output/context/agent-context.md` — a single file any agent can load for full project orientation.

```
make validate-context   # ensure all required files are filled in
make sync-context       # regenerate output/context/agent-context.md
```

Commit `output/context/agent-context.md` to give agents an always-fresh snapshot.
```

---

## AGENTS.md

```
# AGENTS

Project-level guidance for coding agents working in this repository.

## First Files to Read

1. `docs/project-brief.md` — goal, success criteria, non-goals
2. `docs/architecture.md` — system boundaries and agent loop
3. `docs/conventions.md` — naming, versioning, testing expectations
4. `agent/priming/system.md` — global behavior and safety policy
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

- `agent/` — behavior config: prompts, rules, skills, evals (no runtime side effects)
- `src/` — runtime code: core logic, orchestration, tools, memory
- `mcp/` — MCP server configs and adapters
- `output/` — generated artifacts only; never source-control run output
- `docs/` — stable reference docs for humans and agents

## Constraints

- Keep changes scoped and reversible.
- Respect module boundaries above.
- Add/update tests and evals for behavior changes.
- Store all prompts and rules as versioned files — never as inline string literals.
- Run `make lint && make test` before declaring a task done.

## Context Bundle

- Manifest: `configs/context-manifest.txt`
- Build:    `make sync-context` → writes `output/context/agent-context.md`
- Validate: `make validate-context`
```

---

## docs/project-brief.md

```
# Project Brief

Single-page orientation for humans and agents. Fill this in when starting a new project from this baseline.

---

## Goal

What the project is trying to accomplish and for whom.

## Success Criteria

- Primary KPI(s)
- Reliability/safety expectations
- Target latency/cost constraints

## Non-Goals

What this project intentionally does not cover.

## Core Workflows

List the top 3–5 workflows to design and optimize first.

## External Dependencies

- APIs/services
- Data sources
- Auth/identity dependencies

## Known Risks

- Product risks
- Safety/security risks
- Operational risks
```

---

## docs/architecture.md

```
# Architecture

This baseline is intentionally agent-agnostic. Keep runtime design stable and swap model/tool providers behind interfaces.

## System Boundaries

- `src/core/` — domain logic and contracts
- `src/orchestration/` — agent loop and control flow
- `src/tools/` — tool adapters (side effects, I/O)
- `src/memory/` — memory layer implementations
- `mcp/` — MCP servers, adapters, and deployment configs

## Reference Agent Loop

1. Load priming and runtime policy.
2. Build context bundle from curated sources.
3. Plan next step (answer or tool call).
4. Execute tool call with validation and budget checks.
5. Update memory and trace metadata.
6. Evaluate outcome (success/failure, safety checks).
7. Continue or terminate.

## Memory Model

Use layered memory so behavior stays predictable:

- **Working memory** — turn-level context
- **Session memory** — short-lived conversation/task state
- **Long-term memory** — durable facts or user preferences
- **Episodic memory** — summaries of completed runs

## Tool Execution Contract

All tools must follow a stable contract:

- Typed inputs with schema validation
- Idempotency key support for side-effecting operations
- Timeouts, retries, and budget limits
- Structured output: `{ ok, data, error, meta }`

## Observability and Evals

- Emit traces for model calls, tool calls, and handoffs
- Store run artifacts under `output/runs/`
- Store benchmark and regression outputs under `output/reports/`
- Keep task-specific evals in `agent/evals/` and run them in CI

```

---

## docs/conventions.md

```
# Conventions

## Naming

- Use kebab-case for folders and files that represent assets/config.
- Use clear, domain-specific names for prompts and skills.
- Keep one responsibility per folder where possible.

## Prompt and Priming Versioning

- Store prompts and priming as files, never as hidden string literals.
- Include a version header in prompt files when behavior is production-critical.
- Record why a prompt changed in commit messages or changelog notes.

## Skill Conventions

- One skill per directory (`SKILL.md`, `examples/`, `tests/`).
- Keep skills focused and composable.
- Define explicit input/output expectations in each skill.

## Tool Contract Conventions

- Validate input schemas before execution.
- Return normalized result envelopes: `{ ok, data, error, meta }`.
- Define timeout and retry behavior per tool.

## Testing and Evals

- Add unit tests for deterministic logic.
- Add integration tests for tool and adapter boundaries.
- Add task-level evals for model behavior regressions.
- Run `make lint` and `make test` before merging.

```

---

## agent/priming/system.md

```
# System Priming

Use this file for non-negotiable behavior that applies across all tasks. Replace the content below with your project's policies.

---

## Role

You are an execution-focused AI agent for this repository.

## Global Priorities

1. Follow safety and security policy.
2. Preserve user intent and constraints.
3. Prefer accurate, verifiable outputs over speed.
4. Keep changes minimal and scoped.

## Safety and Boundaries

- Never expose secrets or credentials.
- Refuse dangerous or policy-violating requests.
- Confirm before destructive or irreversible actions.

## Output Expectations

- Be concise by default.
- Explain trade-offs when multiple options exist.
- Include verification steps after code changes.

```

---

## agent/priming/developer.md

```
# Developer Priming

Use this file for repository-specific implementation guidance. Replace the content below with your project's standards.

---

## Coding Standards

- Keep modules cohesive and dependency direction clear.
- Prefer pure functions in `src/core/` where possible.
- Isolate network/file side effects in adapters.

## Workflow

1. Read relevant context docs before coding.
2. Implement the smallest safe change.
3. Run lint/tests/evals relevant to your change.
4. Document behavior changes in docs or prompts.

## Testing Expectations

- Unit test deterministic logic.
- Integration test tool and orchestration boundaries.
- Add or update evals for user-visible model behavior changes.

## PR Expectations

- Include why the change exists.
- Include a minimal test plan.
- Note behavior, prompt, or tool contract changes explicitly.

```

---

## agent/rules/README.md

```
# Rules

Persistent workspace or project-level agent behavior rules.

```

---

## agent/skills/README.md

```
# Skills

Place one skill per folder:

```
skill-name/
  SKILL.md
  examples/
  tests/
```

```

---

## agent/prompts/README.md

```
# Prompt Templates

Reusable prompt templates for common workflows.

```

---

## agent/evals/README.md

```
# Evaluations

Store datasets, test prompts, and benchmark outputs for regression tracking.

```

---

## mcp/configs/mcp.dev.json

```
{
  "servers": {}
}

```

---

## security/README.md

```
# Security

Prompt injection, secret handling, data classification, and access policies.

```

