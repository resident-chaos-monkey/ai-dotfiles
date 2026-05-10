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
| **Distribution CLI** | `cli/` | TypeScript CLI (`sync-agents`) that distributes `agent/` config to Cursor and Claude Code |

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

**Adding your first skill:** copy `agent/skills/example_skill/` to a new folder, rename it, and fill in `SKILL.md`, `examples/`, and `tests/`. For the full build-evaluate-iterate workflow, see `agent/skills/skill-creator/SKILL.md`.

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
| `make setup` | Create `.venv`, install `requirements-dev.txt`, install CLI (`cli/`) |
| `make validate-context` | Check all required context files exist |
| `make sync-context` | Rebuild `output/context/agent-context.md` |
| `make sync-agents` | Distribute `agent/` config to `.cursor/` and `.claude/` |
| `make validate-agents` | Dry-run sync: exit non-zero if tool files are out of date |
| `make lint` | Run linter |
| `make test` | Run tests |
| `make run` | Run agent (placeholder script) |
| `make run-advisor` | Run Anthropic executor loop with `ask_advisor` (needs `.env`; see `.env.example`) |
