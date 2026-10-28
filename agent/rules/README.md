# Rules

Persistent workspace or project-level agent behavior rules.

## Included rules

| File | Description |
|------|-------------|
| `agent-behavior.md` | Always-on execution discipline: evidence-driven, safe-by-default, structured response format, working strategy |
| `code-conventions.md` | Naming, module structure, and secret-handling conventions |
| `testing.md` | Test runner conventions: check the project's own config for framework and paths |

All rules selected in `.agent-sync.json` are distributed by `make sync-agents`. Workspace Cursor rules go to `.cursor/rules/*.mdc`. User-level Cursor rules go to `~/.cursor/plugins/local/sync-agents/rules/*.mdc`, which Cursor loads in every repo. Claude Code reads `AGENTS.md` directly (which points at this folder) for a workspace, and user-level Claude rules go to `~/.claude/rules/*.md`. Claude Code loads that folder by itself, and a rule's `globs` become `paths:` so it loads only for matching files.

To add a rule: create a `.md` file here with a valid `name`, `type: rule`, `description`, and optionally `compatible_tools` and `globs`. Run `make doctor`, then `make sync-agents`.

A rule with no `globs` always loads. To make one tool behave differently, add a block named after the tool. Its keys override the shared ones for that tool only:

```yaml
globs: ["**/*.ts"]
cursor:
  alwaysApply: true   # Cursor: always on
  globs: []           # an empty list clears the shared globs
claude:
  paths: ["src/**"]   # Claude Code: only under src/
```

`cursor:` accepts `description`, `globs` and `alwaysApply`. `claude:` accepts `globs` and `paths`.

