# CLAUDE

Claude Code project instructions. Read `AGENTS.md` first for full project guidance.

## Quick Reference

- `AGENTS.md` — module boundaries, key commands, constraints
- `docs/project-brief.md` — what this project does and why
- `output/context/agent-context.md` — pre-built context snapshot (run `make sync-context` to refresh)

## Workflow

1. Read `AGENTS.md` and `docs/project-brief.md` before starting any task.
2. For multi-step tasks (3+ steps), use the TodoWrite tool to track progress.
3. Use extended thinking for architecture or design decisions.
4. After code changes, run `make lint && make test`.
5. Store run output in `output/runs/` or `output/reports/` — not in source dirs.

## Claude-Specific Notes

- Prefer `Bash` tool for `make` commands over manual multi-step file operations.
- When modifying prompts or rules, update version headers and note the reason.
- Check `output/context/agent-context.md` for a pre-assembled context snapshot.
- Never commit `.env` — use `.env.example` for schema only.
