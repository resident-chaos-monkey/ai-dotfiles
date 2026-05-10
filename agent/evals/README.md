# Evaluations

> **Status: scaffold** — add datasets, suites, and graders when you have real eval content.

Store datasets, test prompts, graders, baselines, and benchmark outputs for regression tracking.

## Suggested layout (add when you need them)

Create subdirectories only when you have real content — do not keep empty placeholders.

| Area | Typical contents |
|------|------------------|
| **Datasets** | Golden inputs/outputs, JSONL or structured fixtures |
| **Suites** | Grouped eval cases or scenario lists your runner executes |
| **Graders** | Rubrics, automated checks, or LLM-as-judge prompts |
| **Baselines** | Reference scores or outputs for regression comparison |

Example (optional):

```text
agent/evals/
├─ README.md
├─ datasets/
├─ suites/
├─ graders/
└─ baselines/
```
