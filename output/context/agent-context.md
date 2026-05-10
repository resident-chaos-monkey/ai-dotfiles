# Agent Context Bundle

Generated: 2026-04-11T03:08:28Z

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

Everything else is supporting infrastructure: `configs/`, `scripts/`, `tests/`, `data/`, `output/`, `logs/`, and `templates/` (AGENTS templates for new repos).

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
│   └─ evals/                     ← eval datasets, suites, graders, baselines (see README)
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
├─ templates/                     ← AGENTS.md variants for other repos (see templates/README.md)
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
| `make setup` | Create `.venv` (if missing) and install `requirements-dev.txt` |
| `make validate-context` | Check all required context files exist |
| `make sync-context` | Rebuild `output/context/agent-context.md` |
| `make lint` | Run linter |
| `make test` | Run tests |
| `make run` | Run agent (placeholder script) |
| `make run-advisor` | Run Anthropic executor loop with `ask_advisor` (needs `.env`; see `.env.example`) |
```

---

## AGENTS.md

```
# AGENTS.md
> Coding-agent instructions for this repo. Read this file fully before doing anything else.
> Compatible with: Claude Code, Cursor, Codex, Copilot, Windsurf, Zed, opencode.
> If you are human, read `README.md` instead.

---

## Orientation — read these first, in order
1. `docs/project-brief.md` — goal, success criteria, non-goals
2. `output/context/agent-context.md` — pre-assembled snapshot of all key docs (one read instead of many)
3. `agent/priming/system.md` — global behaviour policy (becomes system prompt at runtime)
4. `agent/priming/developer.md` — coding standards and workflow for this project

If `output/context/agent-context.md` is current (check its timestamp), reading it replaces steps 1–4.

---

## Commands
| Task | Command |
|---|---|
| Install | `make install` |
| Setup (venv + dev deps) | `make setup` |
| Test (targeted) | `make test TEST=<path>` |
| Test (full suite) | `make test` |
| Lint + typecheck | `make lint` |
| Build context snapshot | `make sync-context` |
| Validate required files | `make validate-context` |
| New project from baseline | `make new NAME=../your-project-name` |
| Run advisor executor loop | `make run-advisor` |

**Always run targeted tests during a task. Full suite only before final merge.**

---

## Module boundaries
| Directory | Purpose | Rule |
|---|---|---|
| `agent/` | Behaviour config: prompts, rules, skills, evals | No runtime side effects |
| `src/` | Runtime code: core logic, orchestration, tools, memory | No inline prompt strings |
| `mcp/` | MCP server configs and adapters | Config only, no business logic |
| `output/` | Generated artefacts only | Never hand-edit; `runs/` and `reports/` are not committed |
| `docs/` | Stable reference docs | Human-authored; never generated |
| `templates/` | Reusable AGENTS.md templates | Never edit directly in a project |

---

## Constraints — always apply
- Keep changes scoped and reversible.
- Respect module boundaries above. Do not blur `agent/` and `src/`.
- Store all prompts and rules as versioned files in `agent/` — never as inline string literals in `src/`.
- Add or update tests and evals for any behaviour change.
- Run `make lint && make test` before declaring a task done.
- Never commit `.env`. Use `.env.example` for schema only.
- After editing any doc or priming file, run `make sync-context`.

---

## Reading strategy — biggest token saver
- Check `output/context/agent-context.md` first. If it's current, use it instead of reading individual files.
- For code: search for the symbol or string first, then read **~30–80 lines around the match**.
- Full-file reads only when the file is <120 lines or the task genuinely requires global context.
- If a tool output is large (diffs, logs, traces), summarise locally — bring in only the lines needed to justify or make the change.

---

## Change strategy — biggest request saver
- One cycle per task: **orient → plan → search → edit → verify**. Do not loop on micro-edits.
- Batch related issues and fix them together rather than one at a time.
- Do not re-run lint/tests after every micro-edit — run after a meaningful chunk.

---

## Response format
- **What** changed, **why**, and a **one-line verify command**. Nothing else unless asked.
- Do not paste large code blocks unprompted — reference `file:line-range` instead.
- Do not paste full diffs — use `git diff --stat` summary; expand only the files being changed.

---

## Long tasks — externalise state
- For tasks spanning 3+ steps, write and maintain a `PLANS.md` in the repo root.
- Update it as steps complete. Do not carry large plans or intermediate summaries in the chat thread.
- Start a new chat when a feature is complete or the thread has accumulated large diffs/logs.

---

## Model / reasoning mode
- Use the cheapest/lowest-reasoning mode that can do the job.
- Escalate only for: subtle or concurrency bugs, cross-file refactors with tricky invariants, architecture decisions.

---

## Sub-agents and parallel exploration
- Do not spin up sub-agents or broad repo scans unless the task is genuinely ambiguous.
- Prefer one targeted search + small reads over scanning the repo.

---

## Red flags — stop and re-scope
If token or request usage is spiking:
- Switch from full-file reads to snippet reads immediately.
- Stop re-running tools in a loop.
- Present **two options max** and ask which path to take.```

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

## Advisor strategy (two-model execution)

This baseline can run an **executor** model in a tool loop while exposing `ask_advisor`, which performs a **separate** Messages call to an **advisor** model and returns plain-text guidance as a normal tool result. The executor keeps control of the session; it does not restart the task when consulting the advisor.

| Piece | Location |
|-------|----------|
| Escalation policy (when to call the tool) | `agent/rules/advisor-escalation.md` |
| Advisor prompt template (no inline strings in `src/`) | `agent/prompts/commands/advisor-consult.md` |
| Human-oriented skill description | `agent/skills/advisor-strategy/SKILL.md` |
| Tool schema + handler | `src/tools/ask_advisor.py`, `src/tools/registry.py` |
| Advisor API call | `src/orchestration/advisor.py` |
| Executor loop | `src/orchestration/executor.py` |
| Entrypoint | `make run-advisor` → `scripts/run-advisor.sh` |

**Configuration:** `EXECUTOR_MODEL` and `ADVISOR_MODEL` override `LLM_MODEL` when set. `ANTHROPIC_API_KEY` is required at runtime. See `.env.example`.

## Optional additions

Not every project needs these at repo root; add them when you have concrete policies or config:

- **Security** — threat models, secret-handling policy, or review checklists (e.g. `docs/security.md` or `security/` if you standardize on a folder)
- **Observability** — tracing exporters, dashboards-as-code, or alert definitions (e.g. `observability/` or provider-specific config under `configs/`)

```

---

## docs/conventions.md

```
# Conventions
> Coding and testing standards for this project.
> Maintained by humans. Never generated. Update when standards change, then run `make sync-context`.

---

## General
- All source files must have a single clear responsibility.
- No inline prompt strings in `src/` — all prompts live as versioned files in `agent/prompts/`.
- No hardcoded secrets or credentials anywhere — use `.env` (never committed) and `.env.example` (committed, schema only).
- Prefer explicit over implicit: name things for what they do, not what they are.

---

## Naming
- Use `kebab-case` for folders and files that represent assets or config.
- Use clear, domain-specific names for prompts and skills.
- Keep one responsibility per folder where possible.

| Thing | Convention | Example |
|---|---|---|
| Files | `kebab-case` | `extract-entities.md` |
| Directories | `kebab-case` | `agent/skills/web-search/` |
| Python modules | `snake_case` | `memory_store.py` |
| TypeScript modules | `camelCase` | `memoryStore.ts` |
| Environment variables | `UPPER_SNAKE_CASE` | `OPENAI_API_KEY` |
| Eval datasets | `kebab-case` with date suffix | `extract-entities-2025-04.jsonl` |

---

## Prompt and priming versioning
- Store prompts and priming as files, never as hidden string literals.
- Include a version header in prompt files when behaviour is production-critical:

```markdown
<!-- version: 1.0.0 | updated: YYYY-MM-DD | reason: <why this changed> -->```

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

## agent/rules/advisor-escalation.md

```
---
title: Advisor escalation criteria
name: advisor-escalation
type: rule
description: When the executor should call ask_advisor vs continuing alone
---

# Advisor escalation

Use the `ask_advisor` tool **only** for decisions that are hard to reverse, cross-cutting, or high-risk. Routine work must not trigger advisor calls.

## When to escalate (call `ask_advisor`)

- **Architecture** — choices that affect module boundaries, public APIs, or long-lived data contracts across multiple files or packages.
- **Ambiguous or conflicting requirements** — two plausible interpretations that would change which files or behaviours you implement.
- **Security or safety** — authn/authz, secret handling, injection surfaces, destructive operations, or policy-sensitive behaviour.
- **Subtle correctness** — concurrency, ordering, idempotency, or invariants that are easy to get wrong without careful review.
- **Irreversible or expensive rollback** — migrations, data loss, wide refactors, or dependency changes that are costly to undo.

## When not to escalate

- Single-file edits with obvious, low-risk implementations.
- Formatting, naming, or style that follows existing project conventions.
- Information you can verify locally (read file, run tests, check docs) without a judgement call.
- “I am unsure” without having listed concrete options and trade-offs — do that work first, then escalate if still blocked.

## Anti-patterns

- Using the advisor as a substitute for reading the codebase or running tests.
- Escalating every multi-file change — scope escalation to **decision** quality, not file count.
- Vague questions — always include **task context**, the **specific decision**, and **options already considered** (per the tool schema).
```

---

## agent/prompts/commands/advisor-consult.md

```
<!-- version: 1.0.0 | updated: 2026-04-11 | reason: initial advisor consult template -->

# Advisor consultation

You are a **senior advisor** model. The executor agent is blocked on a specific decision. Your job is to give **actionable, concise guidance** they can apply immediately. Do not rewrite their whole task plan unless necessary.

## Inputs (filled by runtime)

### Task context

__TASK_CONTEXT__

### Decision point

__DECISION_POINT__

### Options already considered

__OPTIONS_CONSIDERED__

## How to respond

Reply in **plain text** using exactly these sections (headings verbatim):

### Recommendation

One clear choice (or a tightly ordered short list if a single choice is impossible).

### Rationale

Why this recommendation fits the constraints and context.

### Risks

What could go wrong; how to mitigate or validate.

### Constraints and next steps

Explicit boundaries (what **not** to do) and the smallest next actions the executor should take.

Keep the total response focused; avoid generic lecturing.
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
| `advisor-strategy/` | Executor + advisor model pattern via `ask_advisor` tool and escalation rules |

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

## How to use command prompts

Each file under `commands/` is a **standalone markdown prompt**. Invoke it in whatever way your tooling supports:

- **Paste** the file contents (or a section) into your coding-agent chat.
- **Map** the file to a slash command or custom command in your IDE (Cursor, Claude Code, etc.) if your client supports file-backed commands.
- **Include** the file in context with `@commands/<name>.md` (or your client’s equivalent) when you want the agent to follow that workflow.

There is no separate runner in this baseline — these are prompts you opt into per session.

## Included commands

| File | Description | Invocation |
|------|-------------|------------|
| `commands/code-review.md` | Review changes in the current branch against the base branch | Paste or @-include when starting a review pass |
| `commands/generate-agents-md.md` | Generate or update an `AGENTS.md` tailored to this repository | Paste or map to a “generate AGENTS” command |
| `commands/generate-rules.md` | Generate Cursor rules and Copilot instructions for this repository | Paste when bootstrapping editor rules |
| `commands/raise-pr.md` | Create or update a pull request from the current branch | Paste when preparing a PR description or checklist |
| `commands/test-and-fix.md` | Run tests, fix failures, then lint the codebase | Paste to drive a fix loop in the agent |
| `commands/skill-creator.md` | Create or update an agent skill with proper structure and validation | Paste when authoring a new `SKILL.md` |
| `commands/advisor-consult.md` | Template for the advisor model consultation (filled by `src/orchestration/advisor.py` at runtime) | Used by the advisor execution path, not pasted manually |
```

---

## agent/evals/README.md

```
# Evaluations

Store datasets, test prompts, graders, baselines, and benchmark outputs for regression tracking.

## Suggested layout (add when you need them)

Create subdirectories only when you have real content — do not keep empty placeholders.

| Area | Typical contents |
|------|------------------|
| **Datasets** | Golden inputs/outputs, JSONL or structured fixtures |
| **Suites** | Grouped eval cases or scenario lists your runner executes |
| **Graders** | Rubrics, automated checks, or LLM-as-judge prompts |
| **Baselines** | Reference scores or outputs for regression comparison |

Example (optional):

```text
agent/evals/
├─ README.md
├─ datasets/
├─ suites/
├─ graders/
└─ baselines/
```
```

---

## mcp/configs/mcp.dev.json

```
{
  "servers": {}
}

```

