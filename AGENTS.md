<!-- ============================================================
SETUP INSTRUCTIONS — delete this entire block when done

1. Fill in the ## Commands table with your real commands
2. Replace the ## Module boundaries table with your actual dirs
3. If this is NOT an agent project (no agent/ or output/ dirs):
   - Delete the sections marked [AGENT PROJECT ONLY]

Done? Delete this block and commit.
============================================================ -->

# AGENTS.md
> Coding-agent instructions for this repo. Read this file fully before doing anything else.
> Compatible with: Claude Code, Cursor, Codex, Copilot, Windsurf, Zed, opencode.
> If you are human, read `README.md` instead.

---

## Orientation — read these first, in order [AGENT PROJECT ONLY]
<!-- DELETE THIS SECTION if this is not an agent project -->
1. `docs/project-brief.md` — goal, success criteria, non-goals
2. `output/context/agent-context.md` — pre-assembled snapshot of all key docs (one read instead of many)
3. `agent/priming/system.md` — global behaviour policy (becomes system prompt at runtime)
4. `agent/priming/developer.md` — coding standards and workflow for this project

If `output/context/agent-context.md` is current (check its timestamp), reading it replaces steps 1–4.

---

## Commands
| Task | Command |
|---|---|
| Install | `` |
| Dev server | `` |
| Test (targeted) | `` |
| Test (full suite) | `` |
| Lint + typecheck | `` |
| Build | `` |
| Build context snapshot | `make sync-context` <!-- DELETE if not an agent project --> |
| Validate required files | `make validate-context` <!-- DELETE if not an agent project --> |

**Always run targeted tests during a task. Full suite only before final merge.**

---

## Module boundaries
<!-- REPLACE this table with your actual directory structure -->
| Directory | Purpose | Rule |
|---|---|---|
| `agent/` | Behaviour config: prompts, rules, skills, evals | No runtime side effects |
| `src/` | Runtime code: core logic, orchestration, tools, memory | No inline prompt strings |
| `mcp/` | MCP server configs and adapters | Config only, no business logic |
| `output/` | Generated artefacts only | Never hand-edit; `runs/` and `reports/` are not committed |
| `docs/` | Stable reference docs | Human-authored; never generated |

---

## Constraints — always apply
- Keep changes scoped and reversible.
- Respect module boundaries above. Do not blur `agent/` and `src/`.
- Run `make lint && make test` before declaring a task done.
- Never commit `.env`. Use `.env.example` for schema only.

<!-- [AGENT PROJECT ONLY] — DELETE these three bullets if not an agent project -->
- Store all prompts and rules as versioned files in `agent/` — never as inline string literals in `src/`.
- Add or update tests and evals for any behaviour change.
- After editing any doc or priming file, run `make sync-context`.

---

## Reading strategy — biggest token saver
<!-- [AGENT PROJECT ONLY] — DELETE this bullet if not an agent project -->
- Check `output/context/agent-context.md` first. If it's current, use it instead of reading individual files.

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