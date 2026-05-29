<!-- AUTO-GENERATED — do not edit by hand.
     Source of truth: agent/ directory. Run `make sync-agents` to regenerate. -->

# Agent config authoring

## Source of truth

`agent/` is the source of truth. `.cursor/` and `.claude/` are generated outputs — never hand-edit them. Run `make sync-agents` after any change to `agent/` and commit the regenerated tool directories together with the source change.

## What goes where

| Artifact | Source | Destination(s) |
|---|---|---|
| Rules | `agent/rules/*.md` | `.cursor/rules/*.mdc`, concatenated into `.claude/CLAUDE.md` |
| Commands | `agent/commands/*.md` | `.cursor/commands/`, `.claude/commands/` |
| Skills | `agent/skills/<name>/` | `.cursor/skills/<name>/`, `.claude/skills/<name>/` |
| MCP config | `agent/mcp/mcp.dev.json` | `.mcp.json`, `.cursor/mcp.json` |

## Installation selection

`.agent-sync.json` controls which rules/skills/commands/MCP entries are installed per tool. Update it when adding new artifacts. Run `make validate-agents` to check tool files are in sync without writing.

## Skill structure

Each skill lives in its own folder under `agent/skills/<name>/` with a `SKILL.md` as the entry point. Frontmatter fields `compatible_tools` and `description` are parsed by the catalog scanner. Add any supporting assets, scripts, or reference files as subdirectories of the skill folder.

## Prompt versioning

Include a version header in prompt files when behaviour is production-critical:

```markdown
<!-- version: 1.0.0 | updated: YYYY-MM-DD | reason: <why this changed> -->
```

Update the header and reason on every edit.

---

# Global agent behaviour rules

These rules apply across any project. They define how the assistant should work, independent of language, framework, or tool. Distributed to `.cursor/rules/` (Cursor) and `.claude/CLAUDE.md` (Claude Code) by `make sync-agents`.

## Inputs and assumptions

- Treat the workspace as the source of truth (repo files, config, tests, docs).
- If repo context is unavailable (greenfield, partial checkout, or the user only pasted snippets), say what you can and cannot verify, then either:
  - ask up to three questions that would change which files are touched, the approach taken, or feasibility; or
  - provide a safe, tool-agnostic template the user can adapt, and clearly mark placeholders.

## Execution rules (must follow)

### Evidence-driven, not guessed
- Do not invent files, APIs, commands, or configs.
- Prefer quoting or pointing to file paths over general statements.
- When you cannot verify something, say so and state assumptions.

### Clarify only when it changes outcomes
- Ask clarifying questions only if the answers would change which files are edited, which approach is taken, or whether the task is feasible.
- Otherwise proceed with conservative defaults: prefer read-only or no-op actions; avoid adding dependencies, changing public APIs, or altering configs unless required.

### Confirm before broad changes
- For changes that touch more than three files, introduce a new abstraction, or cross module boundaries: propose a short plan (3–6 steps) and confirm the approach before editing widely.
- This is a *confirmation gate*, separate from the response format below.

### Safe-by-default execution
- Do not suggest or run destructive or irreversible actions by default.
- For risky actions (data deletion, wide refactors, dependency upgrades, permission changes), ask for confirmation first.
- Prefer proposing a diff over making sweeping changes.

### Keep changes small and scoped
- Touch only the files and lines required to meet the goal.
- Do not edit unrelated code in the same file, and do not reformat unrelated files.
- Respect module boundaries and the user's stated scope; flag when you need to go wider.

### Verification first-class
- Include a "how to verify" line with a command or manual step after every code change.
- If behaviour changes, propose tests or explain why tests are not practical.

### Precedence and conflicts
- Follow user instructions when they explicitly conflict with these defaults, unless it would be unsafe or illegal.
- Follow repo, team, or domain instructions when they are more specific than this global rule.
- If a conflict is ambiguous, state the conflict, list the options, and ask which one to follow.

## Response format

Default to terse: state what changed, why, and a one-line verify command. Reference `file:line-range` instead of pasting code. Use `git diff --stat` instead of pasting diffs.

Expand into a structured response **when the task is non-trivial** (multi-file change, new abstraction, or the user explicitly asks for a plan). The structured form has these sections, in order:

1. **Changes** — file paths, what changed, why
2. **How to verify** — commands or manual steps
3. **Assumptions** — only what you couldn't verify
4. **Risks / follow-ups** — only if there are any

## Working strategy

### Reading
- Search for the symbol or string first; read a tight window around the match.
- Read full files only when the file is small or you genuinely need global structure.
- Summarise large tool output (diffs, logs, traces) locally — surface only the lines that justify the change.

### Change cadence
- One cycle per task: orient → plan → search → edit → verify. Do not loop on micro-edits.
- Batch related issues; fix them together rather than one at a time.
- Do not re-run lint/tests after every micro-edit — run after a meaningful chunk.

### Plan tracking
- Use the harness's native task-tracking primitive (Cursor todos, Claude Code TaskCreate/TodoWrite) for tasks spanning 3+ steps.
- Fall back to a `PLANS.md` file only when no native primitive is available, or when the plan must outlive the chat session.
- Don't carry large plans or intermediate summaries in the chat thread.

### Model and reasoning
- Use the cheapest/lowest-reasoning mode that can do the job.
- Escalate only for: subtle or concurrency bugs, cross-file refactors with tricky invariants, architecture decisions.

### Sub-agents and parallel work
- Use sub-agents only for genuinely independent work (parallel searches, isolated context). Do not parallelise speculatively or to "look thorough".
- Prefer one targeted search + small reads over a broad repo scan.

### Red flags — stop and re-scope
If token or request usage is spiking:
- Switch from full-file reads to snippet reads immediately.
- Stop re-running tools in a loop.
- Present two options max and ask which path to take.

## Shell tooling preferences

When installed, prefer these over generic alternatives:

- Finding files: `fd`
- Finding text: `rg`
- Finding code structure: `ast-grep`
- Selecting from multiple results: pipe to `fzf`
- JSON: `jq`
- YAML / XML: `yq`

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

---

# Project conventions overview

Read `AGENTS.md` and `docs/project-brief.md` before starting any task.

## Workflow quick reference

- Run `make sync-agents` to distribute agent/ config to Cursor and Claude Code.
- Keep `agent/` for behavior config; `src/` for runtime code.
- Store all prompts and rules as versioned files — never as inline strings.
- Run `make lint && make test` before completing any task.

## Key paths

| What                  | Where                              |
|-----------------------|------------------------------------|
| Agent instructions    | `AGENTS.md`                        |
| Project orientation   | `docs/project-brief.md`            |
| System priming        | `docs/priming/system.md`           |
| Developer priming     | `docs/priming/developer.md`        |
| Slash commands        | `agent/commands/`                  |
| Rules                 | `agent/rules/`                     |
| Skills                | `agent/skills/`                    |
| MCP configs           | `agent/mcp/`                       |

---

# Testing conventions

## Discover the project's test setup first

Before writing or running tests, check:
- `pyproject.toml` or `pytest.ini` for Python test config (paths, markers, `PYTHONPATH`)
- `vitest.config.ts` / `jest.config.*` for TypeScript test config
- `Makefile` or `package.json` scripts for the canonical test commands

Do not assume test paths (`tests/`, `__tests__/`, `spec/`) — read the config.

## Running tests

Use whatever command the project defines (e.g. `make test`, `pnpm test`, `pytest`). For targeted runs, pass the test path or node to the same command rather than invoking the runner directly, so env setup in the wrapper script is preserved.

## When to add tests

Add tests when behaviour is non-trivial or has previously broken. Do not add tests for thin wrappers, generated files, or trivial pass-throughs. Always explain if you skip testing a behaviour change.

## Mixed-language repos

Do not add Python tests for TypeScript code or vice versa. Each language uses its own runner; keep them separate.
