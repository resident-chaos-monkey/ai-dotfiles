---
title: Project conventions overview
name: project-overview
type: rule
compatible_tools: [cursor, copilot, claude, windsurf, amp]
description: Project conventions for this AI agent baseline workspace
alwaysApply: true
---

# Project conventions overview

Read `AGENTS.md` and `docs/project-brief.md` before starting any task.

## Workflow quick reference

- Run `make sync-context` to rebuild the context bundle after editing docs or priming files.
- Run `make sync-agents` to distribute agent/ config to Cursor and Claude Code.
- Keep `agent/` for behavior config; `src/` for runtime code.
- Store all prompts and rules as versioned files — never as inline strings.
- Run `make lint && make test` before completing any task.

## Key paths

| What                  | Where                              |
|-----------------------|------------------------------------|
| Agent instructions    | `AGENTS.md`                        |
| Project orientation   | `docs/project-brief.md`            |
| Context snapshot      | `output/context/agent-context.md`  |
| System priming        | `agent/priming/system.md`          |
| Developer priming     | `agent/priming/developer.md`       |
| Skills                | `agent/skills/`                    |
| MCP configs           | `mcp/configs/`                     |
