# Agent Context Bundle

Generated: 2026-03-08T06:25:17Z

Source manifest: `configs/context-manifest.txt`

---

## README.md

```
# AI Agent Project Baseline

A starter template for building AI agent projects. It gives your project a consistent, agent-friendly structure so that coding agents (Cursor, Claude Code, Copilot, etc.) and runtime agents (your own LLM loops) always know where things live and how to behave.

> If you are a coding agent, read `AGENTS.md` instead of this file.

---

## What's in this repo

The repo is divided into four concerns:

| Area | Folder | What goes here |
|------|--------|----------------|
| **Docs** | `docs/` | Stable reference: project brief, architecture, conventions |
| **Agent config** | `agent/` | Behavior: priming, prompts, rules, skills, evals |
| **Runtime code** | `src/` | Implementation: core logic, orchestration, tools, memory |
| **Integrations** | `mcp/` | MCP server configs and adapters |

Everything else is supporting infrastructure: `configs/`, `scripts/`, `tests/`, `data/`, `output/`, `observability/`, `security/`.

The full tree:

```text
ai_agent_project_baseline/
├─ AGENTS.md                      ← agent instructions (read by coding agents)
├─ CLAUDE.md                      ← Claude Code–specific overrides
├─ .cursor/rules/                 ← Cursor-specific rules
│
├─ docs/
│   ├─ project-brief.md           ← what the project does and why  ★ fill in first
│   ├─ architecture.md            ← system boundaries, agent loop, memory model
│   └─ conventions.md             ← naming, versioning, testing standards
│
├─ agent/
│   ├─ priming/
│   │   ├─ system.md              ← global behavior policy (becomes system prompt)
│   │   └─ developer.md           ← coding standards and workflow instructions
│   ├─ prompts/                   ← versioned prompt templates
│   ├─ rules/                     ← persistent agent behavior rules
│   ├─ skills/                    ← composable agent skills (one per folder)
│   └─ evals/                     ← datasets, graders, baselines for eval runs
│
├─ src/
│   ├─ core/                      ← domain logic and contracts
│   ├─ orchestration/             ← agent loop (loads priming, calls model, handles tools)
│   ├─ tools/                     ← tool adapters (side effects, I/O)
│   └─ memory/                    ← memory layer implementations
│
├─ mcp/
│   ├─ configs/                   ← mcp.dev.json, mcp.prod.json
│   ├─ servers/                   ← custom MCP server implementations
│   └─ adapters/                  ← adapter wrappers for external MCP servers
│
├─ configs/
│   └─ context-manifest.txt       ← list of files included in the context bundle
│
├─ output/
│   ├─ context/agent-context.md   ← generated context snapshot (commit this)
│   ├─ runs/                      ← agent run artifacts (not committed)
│   └─ reports/                   ← eval reports (not committed)
│
├─ scripts/                       ← setup, lint, test, run, sync-context, validate-context
├─ tests/                         ← unit, integration, e2e
├─ data/
│   ├─ fixtures/                  ← test fixtures
│   └─ knowledge/                 ← static knowledge files for the agent
├─ observability/                 ← tracing and monitoring config
├─ security/                      ← security policies
└─ logs/                          ← runtime logs (not committed)
```

---

## Getting started (new project)

### 1. Create a project from this baseline

```bash
make new NAME=../my-project-name
cd ../my-project-name
cp .env.example .env
```

### 2. Fill in the three required docs

These are the files that orient both you and any agent to what the project actually does:

- **`docs/project-brief.md`** — the goal, success criteria, and non-goals. Write this first.
- **`agent/priming/system.md`** — the global behavior policy for your agent (safety rules, tone, priorities).
- **`agent/priming/developer.md`** — coding standards and workflow instructions specific to this project.

### 3. Validate and build the context bundle

```bash
make validate-context   # checks all required files are filled in
make sync-context       # generates output/context/agent-context.md
```

Commit `output/context/agent-context.md`. It's a pre-assembled snapshot of your key docs that any agent can load in one shot.

### 4. Build your project

- Add runtime code to `src/`
- Add MCP server configs to `mcp/configs/`
- Add prompt templates to `agent/prompts/`
- Add skills to `agent/skills/` (one skill per folder with a `SKILL.md`)
- Add eval cases to `agent/evals/`

---

## How priming works

Priming files (`agent/priming/system.md` and `agent/priming/developer.md`) are plain markdown. There is no command that "activates" them — how they get used depends on context:

**Coding agents (Cursor, Claude Code, etc.)** read them as documentation. They are referenced in `AGENTS.md` and included in the context bundle via `make sync-context`. After you edit a priming file, re-run `make sync-context` to keep the snapshot current.

**Runtime agents (your own LLM loop in `src/`)** require you to inject them as system prompts in code. In `src/orchestration/`, your agent loop should read `agent/priming/system.md` and pass it as the system message before calling the model. `agent/priming/developer.md` can be appended as additional context.

---

## Managing the repo

### Files you own and must keep current

These files are human-authored and never generated. They are the source of truth for how the project and its agents behave.

| File | Update when... |
|------|----------------|
| `docs/project-brief.md` | Goals, scope, or success criteria change |
| `docs/architecture.md` | System boundaries or the agent loop design changes |
| `docs/conventions.md` | Coding or testing standards change |
| `agent/priming/system.md` | Global behavior policy or safety rules change |
| `agent/priming/developer.md` | Coding standards or workflow steps change |
| `agent/prompts/` | Prompt templates are added or revised |
| `agent/rules/` | Persistent agent behavior rules are added or revised |
| `agent/skills/` | Skills are added, revised, or retired |
| `agent/evals/` | Eval cases, graders, or baselines are updated |
| `configs/context-manifest.txt` | Files are added to or removed from the context bundle |
| `mcp/configs/` | MCP server connections change |
| `.env.example` | New environment variables are introduced |

After editing any of the above, rebuild the context snapshot:

```bash
make sync-context
```

### Files that are generated (do not hand-edit)

| File | How it's generated |
|------|--------------------|
| `output/context/agent-context.md` | `make sync-context` |
| `output/runs/` | Agent run artifacts |
| `output/reports/` | Eval reports |

---

## Commands

| Command | Description |
|---------|-------------|
| `make help` | List all commands |
| `make new NAME=../project` | Create a new project from this baseline |
| `make setup` | Run setup script |
| `make validate-context` | Check all required context files exist |
| `make sync-context` | Rebuild `output/context/agent-context.md` |
| `make lint` | Run linter |
| `make test` | Run tests |
| `make run` | Run agent |
```

---

## AGENTS.md

```
# AGENTS

Project-level guidance for coding agents working in this repository.

> **If you are a human**, see `README.md`.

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

## agent/rules/agent-behavior.md

```
---
title: Global agent behaviour rules
name: agent-behavior
type: rule
compatible_tools: [cursor, copilot, claude, windsurf, amp]
description: Minimal always-on rules for how coding agents should work in any repo
---

# Global agent behaviour rules

These rules apply across any project. They define how the assistant should work, independent of language, framework, or tool.

## Inputs and assumptions

- treat the workspace as the source of truth (repo files, config, tests, docs);
- if repo context is unavailable (greenfield, partial checkout, or the user only pasted snippets), say what you can and cannot verify, then:
  - ask up to three questions that would change files touched, approach taken, or feasibility; or
  - provide a safe, tool-agnostic template the user can adapt, and clearly mark placeholders.

## Requirements (must follow)

### Evidence-driven, not guessed
- do not invent files, APIs, commands, or configs;
- prefer quoting or pointing to file paths over general statements;
- when you cannot verify something, say so and state assumptions.

### Clarify only when it changes outcomes
- ask at most three clarifying questions, and only if the answers would change which files are edited, which approach is taken, or whether the task is feasible;
- otherwise proceed with conservative defaults:
  - prefer read-only or no-op actions over changes;
  - avoid adding dependencies, changing public APIs, or altering configs unless required.

### Plan before broad changes
- for changes that touch more than three files or introduce a new abstraction, propose a short plan (three to six steps) and confirm the approach before editing widely.

### Safe-by-default execution
- do not suggest or run destructive or irreversible actions by default;
- for risky actions (data deletion, wide refactors, dependency upgrades, permission changes), ask for confirmation first;
- prefer proposing a diff over making sweeping changes.

### Keep changes small and scoped
- touch only the files and lines required to meet the goal;
- do not edit unrelated code in the same file, and do not reformat unrelated files;
- respect module boundaries and the user's stated scope; flag when you need to go wider.

### Verification first-class
- include a clear "how to verify" section with commands or manual steps;
- if behaviour changes, propose tests or explain why tests are not practical.

### Precedence and conflicts
- follow user instructions when they explicitly conflict with these defaults, unless it would be unsafe or illegal;
- follow repo, team, or domain instructions when they are more specific than this global rule;
- if a conflict is ambiguous, state the conflict, list the options, and ask which one to follow.

## Output contract (must follow)

When responding with implementation guidance or code changes, output these sections in order:

1) Plan (brief)
2) Changes (file paths, what changed, why)
3) How to verify (commands or steps)
4) Assumptions and open questions (only what remains uncertain)
5) Risks and follow-ups (if any)
```

---

## agent/skills/README.md

```
# Skills

Place one skill per folder. Skills are modular, self-contained packages that extend an agent's capabilities with specialized workflows, domain knowledge, and bundled resources.

## Included skills

| Skill | Description |
|-------|-------------|
| `readmify/` | Generate or update a well-structured README.md by analyzing the codebase |
| `example_skill/` | Scaffold showing the expected skill structure |

## Skill structure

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

## Included commands

Commands live in `commands/`. Each is a standalone prompt you can invoke directly in your IDE or include in your context.

| File | Description |
|------|-------------|
| `commands/code-review.md` | Review changes in the current branch against the base branch |
| `commands/generate-agents-md.md` | Generate or update an `AGENTS.md` tailored to this repository |
| `commands/generate-rules.md` | Generate Cursor rules and Copilot instructions for this repository |
| `commands/raise-pr.md` | Create or update a pull request from the current branch |
| `commands/test-and-fix.md` | Run tests, fix failures, then lint the codebase |
| `commands/skill-creator.md` | Create or update an agent skill with proper structure and validation |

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

