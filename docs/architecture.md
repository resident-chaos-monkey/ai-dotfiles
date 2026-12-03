# Architecture

This baseline is intentionally agent-agnostic. Project code lives in `src/`; everything that gets installed into a coding-agent harness lives in `agent/`. Documentation, including priming, lives in `docs/`.

## System Boundaries

- `src/` — your project's runtime code. Empty in the baseline. Add subfolders (e.g. `src/core/`, `src/orchestration/`, `src/tools/`) when concrete code lands. Don't pre-create empty folders.
- `agent/` — coding-agent config installed into harnesses by `make sync-agents`:
  - Grok Build has two surfaces, the desktop app (formerly Cursor) and the CLI (`grok`). The `grok` scopes write for both; see the table in `README.md`.
  - `agent/commands/` → `.claude/commands/`; for Grok Build, `.agents/skills/<id>/SKILL.md` (a skill run only as `/<id>`)
  - `agent/mcp/` → `.cursor/mcp.json` (both Grok Build surfaces read it), `.mcp.json` (Claude Code)
  - `agent/rules/` → for the Grok Build desktop app, `.cursor/rules/*.mdc` in a workspace (committed, so Grok Bot and cloud agents working on a clone see it) or the local plugin `~/.cursor/plugins/local/sync-agents/rules/` for every repo; for the Grok Build CLI, `.grok/rules/*.md` or a managed block in `~/.grok/AGENTS.md`. For Claude Code, a workspace reads `AGENTS.md` directly, and user-level rules go to `~/.claude/rules/*.md` (globs become `paths:`).
  - `agent/skills/` → `.agents/skills/` (both Grok Build surfaces read it; committed, so Grok Bot and cloud agents working on a clone see it), `.claude/skills/`
  - `.agent-sync.json` chooses what goes to each scope. Its `profiles` block adds items only on machines where `DOTFILES_PROFILE` matches.
- `npx-skills.txt` — marketplace skills installed with `make install-skills` into `~/.agents/skills/`. Personal machines only. Both Grok Build surfaces read that folder directly, and `npx skills` links each skill into `~/.claude/skills/` for Claude Code.
- `docs/` — stable, human-authored reference. Includes `docs/priming/` (system + developer prompts read by AGENTS.md and consumable as system prompts by any runtime you build).

## Reference Agent Loop

When you build a runtime agent in `src/`, a typical loop looks like:

1. Load priming and runtime policy.
2. Plan next step (answer or tool call).
3. Execute tool call with validation and budget checks.
4. Evaluate outcome (success/failure, safety checks).
5. Continue or terminate.

## Tool Execution Contract

Tools that the runtime exposes to the model should follow a stable contract:

- Typed inputs with schema validation
- Idempotency key support for side-effecting operations
- Timeouts, retries, and budget limits
- Structured output: `{ ok, data, error, meta }`

## Observability and Evals

- Emit traces for model calls, tool calls, and handoffs.
- Persist run artifacts and benchmark reports under a path the runtime owns (e.g. `output/runs/`, `output/reports/`) — create the folder on first write rather than pre-committing it.
- Keep evals next to the runtime that produces them (e.g. `evals/` at the repo root) when you have real eval content.

## Optional additions

Not every project needs these at repo root; add them when you have concrete policies or config:

- **Security** — threat models, secret-handling policy, or review checklists (e.g. `docs/security.md` or `security/` if you standardize on a folder).
- **Observability** — tracing exporters, dashboards-as-code, or alert definitions (e.g. `observability/` or provider-specific config under `configs/`).
