# Advisor strategy

## Purpose

Run a **cheaper executor model** for most work, and call a **stronger advisor model** only at hard decision points via the `ask_advisor` tool. The executor keeps control of the loop; the advisor returns guidance as a normal tool result.

## Inputs

- **Task** — user goal and constraints (in the executor conversation).
- **Escalation rule** — follow `agent/rules/advisor-escalation.md` when deciding whether to call `ask_advisor`.
- **Tool payload** — `task_context`, `decision_point`, optional `options_considered` (see runtime tool schema).

## Steps

1. Execute normally with the executor model and standard tools.
2. When you hit a decision matching escalation criteria, call `ask_advisor` with structured fields (no vague one-liners).
3. Apply the advisor’s **Recommendation** and **Next steps**; treat **Risks** as test/review requirements.
4. Continue the task; do not restart the session unless the advisor exposes a fundamental scope error.

## Output

- Continued executor output: code, docs, or final answer to the user.
- Advisor output is **ephemeral tool feedback** unless you persist it in run logs.

## Quality checks

- Escalations are **sparse** and **specific**.
- Every `ask_advisor` call includes **options considered** when more than one path exists.
- After guidance, the executor **commits** to a direction and verifies (tests, lint, manual checks) as appropriate.
