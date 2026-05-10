# Architecture

This baseline is intentionally agent-agnostic. Keep runtime design stable and swap model/tool providers behind interfaces.

## System Boundaries

- `src/core/` — domain logic and contracts
- `src/orchestration/` — agent loop and control flow
- `src/tools/` — tool adapters (side effects, I/O)
- `src/memory/` — memory layer implementations
- `mcp/` — MCP servers, adapters, and deployment configs

## Reference Agent Loop

1. Load priming and runtime policy.
2. Build context bundle from curated sources.
3. Plan next step (answer or tool call).
4. Execute tool call with validation and budget checks.
5. Update memory and trace metadata.
6. Evaluate outcome (success/failure, safety checks).
7. Continue or terminate.

## Memory Model

Use layered memory so behavior stays predictable:

- **Working memory** — turn-level context
- **Session memory** — short-lived conversation/task state
- **Long-term memory** — durable facts or user preferences
- **Episodic memory** — summaries of completed runs

## Tool Execution Contract

All tools must follow a stable contract:

- Typed inputs with schema validation
- Idempotency key support for side-effecting operations
- Timeouts, retries, and budget limits
- Structured output: `{ ok, data, error, meta }`

## Observability and Evals

- Emit traces for model calls, tool calls, and handoffs
- Store run artifacts under `output/runs/`
- Store benchmark and regression outputs under `output/reports/`
- Keep task-specific evals in `agent/evals/` and run them in CI

## Advisor strategy (two-model execution)

This baseline can run an **executor** model in a tool loop while exposing `ask_advisor`, which performs a **separate** Messages call to an **advisor** model and returns plain-text guidance as a normal tool result. The executor keeps control of the session; it does not restart the task when consulting the advisor.

| Piece | Location |
|-------|----------|
| Escalation policy (when to call the tool) | `agent/rules/advisor-escalation.md` |
| Advisor prompt template (no inline strings in `src/`) | `agent/prompts/commands/advisor-consult.md` |
| Human-oriented skill description | `agent/skills/advisor-strategy/SKILL.md` |
| Tool schema + handler | `src/tools/ask_advisor.py`, `src/tools/registry.py` |
| Advisor API call | `src/orchestration/advisor.py` |
| Executor loop | `src/orchestration/executor.py` |
| Entrypoint | `make run-advisor` → `scripts/run-advisor.sh` |

**Configuration:** `EXECUTOR_MODEL` and `ADVISOR_MODEL` override `LLM_MODEL` when set. `ANTHROPIC_API_KEY` is required at runtime. See `.env.example`.

## Optional additions

Not every project needs these at repo root; add them when you have concrete policies or config:

- **Security** — threat models, secret-handling policy, or review checklists (e.g. `docs/security.md` or `security/` if you standardize on a folder)
- **Observability** — tracing exporters, dashboards-as-code, or alert definitions (e.g. `observability/` or provider-specific config under `configs/`)

