# Copilot instructions — ai-dotfiles

`AGENTS.md` is the full set of instructions. If the two differ, follow `AGENTS.md`.

## What this repo is

Coding-agent config (rules, skills, slash commands, MCP server connections) for Grok Build and Claude Code. It is kept in `agent/`, and a TypeScript CLI in `cli/` distributes it to the folders each tool reads (`make sync-agents`). Documentation lives in `docs/`.

## Source of truth and generated files

`agent/` is the source of truth. `.cursor/`, `.grok/`, `.agents/`, `.claude/` and `.mcp.json` are **generated outputs** — never edit them by hand. After changing anything under `agent/`, run `make sync-agents`. Only `.cursor/rules/`, `.agents/` and their `.sync-agents.json` manifests are committed, so include any changes to them with the `agent/` change. Never run `git commit` or `git push`: leave changes for the user to review.

`.agent-sync.json` controls which rules/skills/commands/MCP entries are installed per tool. Update it when adding new artifacts.

## Key paths

| What | Where |
|---|---|
| Agent instructions | `AGENTS.md` |
| Architecture | `docs/architecture.md` |
| Conventions | `docs/conventions.md` |
| Rules source | `agent/rules/` |
| Commands source | `agent/commands/` |
| Skills source | `agent/skills/` |
| MCP config source | `agent/mcp/` |
| `sync-agents` CLI | `cli/` |
| Marketplace skills (personal only) | `npx-skills.txt` |

## Commands

```bash
make setup              # .venv + Python dev deps + pnpm install in cli/
make lint               # shellcheck on scripts/, ruff on tests/
make test               # pytest (exit code 5 = no tests collected, treated as OK), then CLI tests
make test TEST=path::node  # targeted pytest only
cd cli && pnpm test     # sync-agents CLI tests (vitest) only
make sync-agents        # distribute agent/ to the tool configs (no prompts)
make validate-agents    # dry-run sync; exits non-zero if out of date
make doctor             # check .agent-sync.json and agent/ frontmatter for mistakes
```

## Code conventions

- **Naming**: `kebab-case` for files and folders; `snake_case` for Python modules; `kebab-case` for TypeScript modules; `UPPER_SNAKE_CASE` for environment variables.
- **No inline prompts**: all prompt text lives as versioned files in `agent/commands/` or `agent/skills/` — never as string literals in code.
- **Secrets**: use `.env` (not committed) and `.env.example` (committed, schema only). No hardcoded credentials.
- **Ruff**: line-length 100, rules E F I UP B. Run via `make lint`.
- **TypeScript**: `strict: true`, `target: ES2022`, `moduleResolution: bundler` in `cli/tsconfig.json`.

## Authoring skills

Each skill is a folder under `agent/skills/<name>/` with a `SKILL.md` entry point. Frontmatter fields `compatible_tools` and `description` are parsed by the catalog scanner. Supporting files go in subdirectories of the skill folder.

## Prompt versioning

Include this header in production-critical prompt files, and update it on every edit:

```
<!-- version: 1.0.0 | updated: YYYY-MM-DD | reason: <why this changed> -->
```

## How to propose changes safely

- For changes touching more than 3 files, crossing module boundaries, or introducing a new abstraction: outline a short plan (3–6 steps) and wait for confirmation before editing broadly.
- For destructive or hard-to-reverse actions (dependency upgrades, wide refactors, deleting files): ask for confirmation first.
- Prefer a proposed diff over sweeping edits.
- After any code change, include a one-line verify command (`make lint`, `make test`, or a targeted test path).

## When context is missing

If the repo is partially checked out or the task is unclear:
- State what you can and cannot verify.
- Ask at most 3 questions that would change which files are touched or what approach is taken.
- Otherwise proceed with conservative defaults and flag assumptions clearly.
