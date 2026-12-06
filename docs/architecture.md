# Architecture

This baseline is intentionally agent-agnostic. Project code lives in `src/`; everything that gets installed into a coding-agent harness lives in `agent/`. Documentation, including priming, lives in `docs/`.

## System Boundaries

- `src/` — your project's runtime code. Empty in the baseline. Add subfolders (e.g. `src/core/`, `src/orchestration/`, `src/tools/`) when concrete code lands. Don't pre-create empty folders.
- `agent/` — coding-agent config installed into harnesses by `make sync-agents`:
  - Grok Build has two surfaces, the desktop app (formerly Cursor) and the CLI (`grok`). The `grok` scopes write for both; see the table in `README.md`.
  - `agent/commands/` → `.claude/commands/`; for Grok Build, `.agents/skills/<id>/SKILL.md` (a skill run only as `/<id>`)
  - `agent/mcp/` → `.cursor/mcp.json` (both Grok Build surfaces read it), `.mcp.json` (Claude Code)
  - `agent/rules/` → for the Grok Build desktop app, `.cursor/rules/*.mdc` in a workspace (committed, so Grok Bot and cloud agents working on a clone see it) or the local plugin `~/.cursor/plugins/local/sync-agents/rules/` for every repo; for the Grok Build CLI, `.grok/rules/*.md` or a managed block in `~/.grok/AGENTS.md`. For Claude Code, workspace rules are merged into `.claude/CLAUDE.md`, and user-level rules go to `~/.claude/rules/*.md` (globs become `paths:`). Claude Code reads the repo's own `AGENTS.md` only through the `@AGENTS.md` import in `CLAUDE.md`.
  - `agent/skills/` → `.agents/skills/` (both Grok Build surfaces read it; committed, so Grok Bot and cloud agents working on a clone see it), `.claude/skills/`
  - `.agent-sync.json` chooses what goes to each scope. Its `profiles` block adds items only on machines where `DOTFILES_PROFILE` matches.
- `npx-skills.txt` — marketplace skills installed with `make install-skills` into `~/.agents/skills/`. Personal machines only. Both Grok Build surfaces read that folder directly, and `npx skills` links each skill into `~/.claude/skills/` for Claude Code.
- `docs/` — stable, human-authored reference. Includes `docs/priming/` (system + developer prompts read by AGENTS.md and consumable as system prompts by any runtime you build).

## Distribution CLI (`cli/`)

`cli/` is the TypeScript CLI (commander) behind `make sync-agents`. Keep it separate from `agent/`: `agent/` is content, `cli/` only distributes it. The CLI reads `.agent-sync.json` (which items to install per tool and scope) and writes for Grok Build and Claude Code. Key modules:

- `cli/src/core/catalog.ts` — scans `agent/rules/`, `agent/commands/` and `agent/skills/` into `CatalogItem[]`
- `cli/src/core/state.ts` — reads and writes `.agent-sync.json`; `applyProfile` adds `profiles.<DOTFILES_PROFILE>` items (personal-only selections) at sync time
- `cli/src/core/profile.ts` — resolves the machine profile: an exported `DOTFILES_PROFILE`, else the repo's gitignored `.env`
- `cli/src/installers/claude.ts` — writes `.claude/CLAUDE.md` (rules merged, workspace) or `~/.claude/rules/*.md` (user), plus `.claude/commands/` and `.claude/skills/`
- `cli/src/installers/grok-desktop.ts` — Grok Build desktop rules: `.cursor/rules/*.mdc` (workspace) or the local plugin `~/.cursor/plugins/local/sync-agents/rules/*.mdc` (user)
- `cli/src/installers/grok-cli.ts` — Grok Build CLI rules: `.grok/rules/*.md` (workspace) or a managed block in `~/.grok/AGENTS.md` (user)
- `cli/src/installers/agents-skills.ts` — writes commands as skills (`disable-model-invocation: true`) into `.agents/skills/`, the skills folder both Grok Build surfaces read
- `cli/src/commands/sync.ts` — orchestrates the four scopes (`grok`, `grok-user`, `claude`, `claude-user`); `syncGrok` writes each rule for both Grok surfaces and copies skills into `.agents/skills/`, never overwriting a folder it did not install; `--check` is a dry run for CI
- `cli/src/commands/list.ts` — read-only table of catalog items × scopes; marks profile-only selections and selected ids missing from `agent/`
- `cli/src/commands/doctor.ts` — read-only checks: unknown ids or keys in `.agent-sync.json`, bad rule frontmatter, `compatible_tools` mismatches, MCP target files that do not parse, and generated folders a project gitignores

Details the code relies on:

- **Skills:** each skill is a folder `agent/skills/<name>/` with `SKILL.md` as its entry point. The catalog scanner parses its `compatible_tools` and `description` frontmatter.
- **Claude Code rules:** in a workspace they are merged into `.claude/CLAUDE.md`. At user level each rule is a separate file in `~/.claude/rules/`, which Claude Code loads without an import, and rule `globs` become `paths:` frontmatter. Sync does not touch `~/.claude/CLAUDE.md`, except to remove an old `sync-agents:begin` import block if one is left.
- **Per-tool rule overrides:** a rule's `grok:` or `claude:` frontmatter block overrides the shared keys for that tool only (`grok`: `description`, `globs`, `alwaysApply`, applied by the Grok Build desktop app; `claude`: `globs`, `paths`).
- **MCP:** `agent/mcp/mcp.dev.json` is the source. Sync merges it into `.mcp.json` and `.cursor/mcp.json` (workspace) or `~/.claude.json` and `~/.cursor/mcp.json` (user). `.cursor/mcp.json` serves both Grok Build surfaces.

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
