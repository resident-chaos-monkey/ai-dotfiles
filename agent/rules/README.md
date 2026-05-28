# Rules

Persistent workspace or project-level agent behavior rules.

## Included rules

| File | Description |
|------|-------------|
| `agent-behavior.md` | Always-on execution discipline: evidence-driven, safe-by-default, structured response format, working strategy |
| `project-overview.md` | Quick-reference for key paths and the sync-agents workflow — always-on |

All rules with a `compatible_tools` frontmatter field are automatically distributed to `.cursor/rules/*.mdc` by `make sync-agents`. Claude Code reads `AGENTS.md` directly (which points at this folder), so no separate distribution step is needed for Claude Code.

To add a rule: create a `.md` file here with a valid `name`, `type: rule`, `description`, and optionally `compatible_tools`. Run `make sync-agents` after changes.

