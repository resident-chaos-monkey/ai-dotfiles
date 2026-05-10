# Skills

Place one skill per folder. Skills are modular, self-contained packages that extend an agent's capabilities with specialised workflows, domain knowledge, and bundled resources.

## Included skills

| Skill | Description |
|-------|-------------|
| `readmify/` | Generate or update a well-structured README.md by analyzing the codebase |
| `tdd/` | Test-driven development methodology — write failing tests first, then implement |
| `advisor-strategy/` | Executor + advisor model pattern via `ask_advisor` tool and escalation rules |
| `skill-creator/` | Build, evaluate, and iterate on new skills using a graded eval loop |
| `example_skill/` | Minimal filled-in scaffold to copy when starting a new skill |

## Skill structure

```
skill-name/
  SKILL.md        ← workflow description, activation, inputs/outputs
  examples/       ← worked examples showing the skill in action
  tests/          ← eval cases or unit tests for the skill
```

## Starting a new skill

Use `agent/skills/skill-creator/SKILL.md` as the authoritative guide for the full build-evaluate-iterate cycle. For a quick scaffold, copy `agent/skills/example_skill/` and fill in `SKILL.md`, `examples/`, and `tests/`.

## skill-creator internals

`skill-creator/` has a richer structure than other skills because it bundles its own eval infrastructure:

```
skill-creator/
  SKILL.md
  agents/         ← grader, comparator, analyzer (LLM-as-judge prompts)
  scripts/        ← eval loop runners (run_eval.py, run_loop.py, aggregate_benchmark.py, etc.)
  references/     ← schemas, description-optimization guide, eval-loop reference
  eval-viewer/    ← HTML viewer + report generator for eval results
```

