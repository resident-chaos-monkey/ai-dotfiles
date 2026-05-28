# Architecture

This baseline is intentionally agent-agnostic. Project code lives in `src/`; coding-agent behaviour lives in `agent/`. Keep them separate.

## System Boundaries

- `src/` — your project's runtime code. Empty in the baseline. Add subfolders (e.g. `src/core/`, `src/orchestration/`, `src/tools/`) when concrete code lands. Don't pre-create empty folders.
- `agent/` — coding-agent behaviour: priming, prompts, rules, skills, evals. Distributed to `.cursor/` and `.claude/` by `make sync-agents`.
- `mcp/configs/` — MCP server connection configs.
- `docs/` — stable, human-authored reference.

## Reference Agent Loop

When you build a runtime agent in `src/`, a typical loop looks like:

1. Load priming and runtime policy.
2. Plan next step (answer or tool call).
3. Execute tool call with validation and budget checks.
4. Evaluate outcome (success/failure, safety checks).
5. Continue or terminate.

## Tool Execution Contract

Tools that the runtime exposes to the model should follow a stable contract:

- Typed inputs with schema validation
- Idempotency key support for side-effecting operations
- Timeouts, retries, and budget limits
- Structured output: `{ ok, data, error, meta }`

## Observability and Evals

- Emit traces for model calls, tool calls, and handoffs.
- Persist run artifacts and benchmark reports under a path the runtime owns (e.g. `output/runs/`, `output/reports/`) — create the folder on first write rather than pre-committing it.
- Keep task-specific evals in `agent/evals/` and run them in CI.

## Optional additions

Not every project needs these at repo root; add them when you have concrete policies or config:

- **Security** — threat models, secret-handling policy, or review checklists (e.g. `docs/security.md` or `security/` if you standardize on a folder).
- **Observability** — tracing exporters, dashboards-as-code, or alert definitions (e.g. `observability/` or provider-specific config under `configs/`).
