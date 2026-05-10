# Advisor strategy — examples

## Example 1 — Architecture fork

**Situation:** Adding caching touches `src/core/` contracts and `src/orchestration/` timing.

**Executor calls `ask_advisor` with:** summary of current code paths, whether cache is per-session or durable, options (in-memory vs disk vs none).

**Good advisor output:** single recommendation, explicit “do not” list (e.g. do not break idempotency), suggested validation steps.

## Example 2 — Security-sensitive change

**Situation:** Handling API keys in a new tool adapter.

**Executor escalates before** writing code that reads env or files.

**Good advisor output:** threat-focused rationale, minimal safe pattern, tests to add (e.g. redact keys in logs).
