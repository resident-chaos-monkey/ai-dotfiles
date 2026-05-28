<!-- AUTO-GENERATED — do not edit by hand.
     Source of truth: agent/ directory. Run `make sync-agents` to regenerate. -->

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
