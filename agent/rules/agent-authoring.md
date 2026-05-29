---
title: Agent config authoring
name: agent-authoring
type: rule
compatible_tools: [cursor, claude]
description: How to author, version, and distribute rules, skills, commands, and MCP configs
globs:
  - "agent/**"
  - ".agent-sync.json"
---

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
