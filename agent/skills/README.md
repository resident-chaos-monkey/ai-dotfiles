# Skills

Place one skill per folder. Skills are modular, self-contained packages that extend an agent's capabilities with specialised workflows, domain knowledge, and bundled resources.

## Included skills

| Skill | Description |
|-------|-------------|
| `readmify/` | Generate or update a well-structured README.md by analyzing the codebase |
| `tdd/` | Test-driven development methodology — write failing tests first, then implement |
| `skill-creator/` | Build, evaluate, and iterate on new skills using a graded eval loop |
| `summarize-file/` | Filled example skill — read a file and return a structured summary. Copy this as a scaffold for new skills. |

## Skill structure

```
skill-name/
  SKILL.md        ← frontmatter (name, description, compatible_tools) + workflow
  assets/         ← templates, reference files (optional)
  scripts/        ← helper scripts the skill invokes (optional)
  references/     ← supporting docs the skill reads (optional)
```

## Starting a new skill

Copy `agent/skills/summarize-file/` as your scaffold — it shows the canonical `SKILL.md` frontmatter. Use `agent/skills/skill-creator/SKILL.md` for the full build-evaluate-iterate cycle.

## skill-creator internals

`skill-creator/` has a richer structure than other skills because it bundles its own eval infrastructure:

```
skill-creator/
  SKILL.md
  agents/         ← grader, comparator, analyzer (LLM-as-judge prompts)
  scripts/        ← eval loop runners (run_eval.py, run_loop.py, etc.)
  references/     ← schemas, description-optimization guide, eval-loop reference
  eval-viewer/    ← HTML viewer + report generator for eval results
```

