# Rules

Persistent agent behaviour rules. They are model- and tool-agnostic: write them for any coding agent, not for one product's tool names.

## Included rules

| File | Description |
|------|-------------|
| `agent-behavior.md` | Always on. Execution discipline: evidence, when to ask, quality bar (no gaming checks, root-cause fixes), honest verification, git safety, response format |
| `code-conventions.md` | Always on. Follow the repo's conventions first; language-neutral defaults for naming, structure, types, errors, security, dependencies |
| `testing.md` | Always on. Find and use the project's test runner, never weaken tests to pass, how to write useful tests |

All rules selected in `.agent-sync.json` are distributed by `make sync-agents`. Grok Build rules are written twice, because its two surfaces read different files. For the desktop app (formerly Cursor), workspace rules go to `.cursor/rules/*.mdc`, and user-level ones to `~/.cursor/plugins/local/sync-agents/rules/*.mdc`, a local plugin it loads in every repo. For the CLI, workspace rules go to `.grok/rules/*.md`, and user-level ones into a managed block in `~/.grok/AGENTS.md`; the CLI ignores frontmatter, so they load in every session. For Claude Code, workspace rules are merged into `.claude/CLAUDE.md`, and user-level rules go to `~/.claude/rules/*.md`. It reads a repo's `AGENTS.md` only when `CLAUDE.md` imports it with `@AGENTS.md`. Claude Code loads that folder by itself, and a rule's `globs` become `paths:` so it loads only for matching files.

To add a rule: create a `.md` file here with a valid `name`, `type: rule`, `description`, and optionally `compatible_tools` and `globs`. Run `make doctor`, then `make sync-agents`.

A rule with no `globs` always loads. To make one tool behave differently, add a block named after the tool. Its keys override the shared ones for that tool only:

```yaml
globs: ["**/*.ts"]
grok:
  alwaysApply: true   # Grok Build desktop app: always on (the CLI ignores frontmatter)
  globs: []           # an empty list clears the shared globs
claude:
  paths: ["src/**"]   # Claude Code: only under src/
```

`grok:` accepts `description`, `globs` and `alwaysApply`. `claude:` accepts `globs` and `paths`. Set `compatible_tools` to `grok` and/or `claude`.

