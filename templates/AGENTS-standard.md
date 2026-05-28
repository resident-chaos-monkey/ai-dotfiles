# AGENTS.md
> Coding-agent instructions for *`<directory/module>`* only. Read this file fully before changing that tree.
> Compatible with: Claude Code, Cursor, Codex, Copilot, Windsurf, Zed, opencode.
> If you are human, read `<directory/module>/README.md` (repo overview: root `README.md`).

<!-- Fill in before using an agent — delete this comment when done:
     1. Replace <directory/module> in the header above with the actual path e.g. utilities/backbuild
     2. Fill in the Commands table
     3. Update the scope constraint bullet to match your directory
-->

All commands below run from the **repository root**.

---

## Tooling for shell interactions 
- Is it about finding FILES? use 'fd'
- Is it about finding TEXT/strings? use 'rg'
- Is it about finding CODE STRUCTURE? use 'ast-grep'
- Is it about SELECTING from multiple results? pipe to 'fzf'
- Is it about interacting with JSON? use 'jq'
- Is it about interacting with YAML or XML? use 'yq'

## Commands
| Task | Command |
|---|---|
| Install | `` |
| Dev / interactive | `` |
| Test (targeted) | `` |
| Test (full module) | `` |
| Lint | `` |
| Build | `` |

**Always run targeted tests under `<directory/module>/tests` during a task. Run the full module test directory before final merge.**

---

## Constraints — always apply
- Scope work to *`<directory/module>`* unless the task explicitly requires other paths.
- Keep changes scoped and reversible.
- Respect the existing directory structure — don't reorganise unless explicitly asked.
- Run lint and tests before declaring a task done.
- Never commit `.env`. Use `.env.example` for schema only.

---

## Reading strategy — biggest token saver
- For code: search for the symbol or string first, then read **~30–80 lines around the match**.
- Full-file reads only when the file is <120 lines or the task genuinely requires global context.
- If a tool output is large (diffs, logs, traces), summarise locally — bring in only the lines needed to justify or make the change.

---

## Change strategy — biggest request saver
- One cycle per task: **orient → plan → search → edit → verify**. Do not loop on micro-edits.
- Batch related issues and fix them together rather than one at a time.
- Do not re-run lint/tests after every micro-edit — run after a meaningful chunk.

---

## Response format
- **What** changed, **why**, and a **one-line verify command**. Nothing else unless asked.
- Do not paste large code blocks unprompted — reference `file:line-range` instead.
- Do not paste full diffs — use `git diff --stat` summary; expand only the files being changed.

---

## Long tasks — externalise state
- For tasks spanning 3+ steps, write and maintain a `PLANS.md` in the repo root.
- Update it as steps complete. Do not carry large plans or intermediate summaries in the chat thread.
- Start a new chat when a feature is complete or the thread has accumulated large diffs/logs.

---

## Model / reasoning mode
- Use the cheapest/lowest-reasoning mode that can do the job.
- Escalate only for: subtle or concurrency bugs, cross-file refactors with tricky invariants, architecture decisions.

---

## Sub-agents and parallel exploration
- Do not spin up sub-agents or broad repo scans unless the task is genuinely ambiguous.
- Prefer one targeted search + small reads over scanning the repo.

---

## Red flags — stop and re-scope
If token or request usage is spiking:
- Switch from full-file reads to snippet reads immediately.
- Stop re-running tools in a loop.
- Present **two options max** and ask which path to take.