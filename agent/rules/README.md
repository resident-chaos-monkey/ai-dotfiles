# Rules

Persistent workspace or project-level agent behavior rules.

## Included rules

| File | Description |
|------|-------------|
| `agent-behavior.md` | Minimal always-on rules for how coding agents should work in any repo — evidence-driven, safe-by-default, structured output contract |
| `advisor-escalation.md` | When the runtime executor should call `ask_advisor` vs continuing alone (architecture, ambiguity, security, irreversible work) |
| `project-overview.md` | Project conventions quick-reference — key paths, workflow checklist, always-on |

All rules with a `compatible_tools` frontmatter field are automatically distributed to tool-specific locations by `make sync-agents`. The sync writes `.cursor/rules/*.mdc` for Cursor and keeps Claude Code rules in `AGENTS.md` (Claude Code reads it directly, so no separate distribution is needed).

To add a rule: create a `.md` file here with a valid `name`, `type: rule`, `description`, and optionally `compatible_tools`. Run `make sync-agents` after changes.

