# Skills

Place one skill per folder. Skills are modular, self-contained packages that extend an agent's capabilities with specialised workflows, domain knowledge, and bundled resources.

Included: `make-public-showcase` and `stress-review` (personal machines only, selected under `profiles.personal` in `.agent-sync.json`). `skill-review` is the prompt for the optional Claude review in `make update-skills`, so it is not synced to any scope. Third-party skills installed with `npx skills` are listed in `npx-skills.txt` at the repo root instead.

## Skill structure

```
skill-name/
  SKILL.md        ← frontmatter (name, description, compatible_tools) + workflow
  assets/         ← templates, reference files (optional)
  scripts/        ← helper scripts the skill invokes (optional)
  references/     ← supporting docs the skill reads (optional)
```

## Starting a new skill

Create `agent/skills/<name>/SKILL.md` with `name`, `description`, and `compatible_tools` frontmatter, add the name to the `skills` list for each scope in `.agent-sync.json`, then run `make sync-agents`.
