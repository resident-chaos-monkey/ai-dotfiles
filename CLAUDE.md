# CLAUDE.md
> Claude Code–specific instructions. Read `AGENTS.md` first — this file only adds Claude-specific behaviour.

---

## Quick reference
- `AGENTS.md` — module boundaries, commands, constraints, reading/change strategy
- `docs/project-brief.md` — what this project does and why
- `output/context/agent-context.md` — pre-built context snapshot (run `make sync-context` to refresh)

---

## Workflow
1. Read `AGENTS.md` fully before starting any task.
2. Check `output/context/agent-context.md` — if current, use it instead of reading individual docs.
3. For tasks with 3+ steps, use `TodoWrite` to track progress and maintain `PLANS.md` for state.
4. Use extended thinking for architecture or design decisions only — not for routine edits.
5. After code changes: `make lint && make test`.
6. Store run output in `output/runs/` or `output/reports/` — never in source dirs.

---

## Claude-specific notes
- Prefer the `Bash` tool for `make` commands over manual multi-step file operations.
- When modifying prompts or rules in `agent/`, update version headers and note the reason for the change.
- After editing any doc or priming file, run `make sync-context` to keep the snapshot current.
- Never commit `.env` — use `.env.example` for schema only.
- If a task is ambiguous, present two options and ask — do not explore broadly to resolve uncertainty.
- Keep chat threads lean: start a new thread when a feature is complete or the thread has accumulated large diffs/logs.