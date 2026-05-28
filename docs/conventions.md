# Conventions
> Coding and testing standards for this project.
> Maintained by humans. Never generated. Update when standards change.

---

## General
- All source files must have a single clear responsibility.
- No inline prompt strings in `src/` — all prompts live as versioned files in `agent/commands/` (slash commands) or `agent/skills/` (skill workflows).
- No hardcoded secrets or credentials anywhere — use `.env` (never committed) and `.env.example` (committed, schema only).
- Prefer explicit over implicit: name things for what they do, not what they are.

---

## Naming
- Use `kebab-case` for folders and files that represent assets or config.
- Use clear, domain-specific names for prompts and skills.
- Keep one responsibility per folder where possible.

| Thing | Convention | Example |
|---|---|---|
| Files | `kebab-case` | `extract-entities.md` |
| Directories | `kebab-case` | `agent/skills/web-search/` |
| Python modules | `snake_case` | `memory_store.py` |
| TypeScript modules | `camelCase` | `memoryStore.ts` |
| Environment variables | `UPPER_SNAKE_CASE` | `OPENAI_API_KEY` |
| Eval datasets | `kebab-case` with date suffix | `extract-entities-2025-04.jsonl` |

---

## Prompt and priming versioning
- Store prompts and priming as files, never as hidden string literals.
- Include a version header in prompt files when behaviour is production-critical:

```markdown
<!-- version: 1.0.0 | updated: YYYY-MM-DD | reason: <why this changed> -->