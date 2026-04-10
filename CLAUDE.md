# CLAUDE.md
> Claude Code–specific instructions. **All other behaviour is in [`AGENTS.md`](AGENTS.md)** — read that file fully first.

---

## Claude-specific behaviour

- For tasks with **3+ steps**, use `TodoWrite` to track progress and maintain `PLANS.md` for state.
- Use **extended thinking** for architecture or design decisions only — not for routine edits.
- Prefer the **`Bash` tool** for `make` commands over manual multi-step file operations.
- When modifying prompts or rules in `agent/`, **update version headers** and note the reason for the change.
- **Keep chat threads lean**: start a new thread when a feature is complete or the thread has accumulated large diffs/logs.
