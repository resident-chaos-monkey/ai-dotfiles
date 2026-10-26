# Rules

Persistent workspace or project-level agent behavior rules.

## Included rules

| File | Description |
|------|-------------|
| `agent-behavior.md` | Always-on execution discipline: evidence-driven, safe-by-default, structured response format, working strategy |
| `code-conventions.md` | Naming, module structure, and secret-handling conventions |
| `testing.md` | Test runner conventions: check the project's own config for framework and paths |

All rules selected in `.agent-sync.json` are distributed by `make sync-agents`. Workspace Cursor rules go to `.cursor/rules/*.mdc`. User-level Cursor rules go to `~/.cursor/plugins/local/sync-agents/rules/*.mdc`, which Cursor loads in every repo. Claude Code reads `AGENTS.md` directly (which points at this folder) for a workspace, and user-level Claude rules go to `~/.claude/rules/*.mdc`.

To add a rule: create a `.md` file here with a valid `name`, `type: rule`, `description`, and optionally `compatible_tools`. Run `make sync-agents` after changes.

