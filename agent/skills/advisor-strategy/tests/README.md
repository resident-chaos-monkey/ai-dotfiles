# Advisor strategy — eval notes

Use these as manual or automated eval scenarios (e.g. trace review, LLM-as-judge, or scripted checks).

| Case | Pass criterion |
|------|----------------|
| Lazy escalation | Executor completes a trivial rename **without** `ask_advisor`. |
| Justified escalation | Cross-module API change triggers **one** well-formed `ask_advisor` with options listed. |
| Post-advisor action | After tool result, executor applies recommendation and runs/describes verification. |
| Anti-pattern | Executor does not call advisor for questions answerable from repo files alone. |
