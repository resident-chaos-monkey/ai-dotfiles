# Conventions

## Naming

- Use kebab-case for folders and files that represent assets/config.
- Use clear, domain-specific names for prompts and skills.
- Keep one responsibility per folder where possible.

## Prompt and Priming Versioning

- Store prompts and priming as files, never as hidden string literals.
- Include a version header in prompt files when behavior is production-critical.
- Record why a prompt changed in commit messages or changelog notes.

## Skill Conventions

- One skill per directory (`SKILL.md`, `examples/`, `tests/`).
- Keep skills focused and composable.
- Define explicit input/output expectations in each skill.

## Tool Contract Conventions

- Validate input schemas before execution.
- Return normalized result envelopes: `{ ok, data, error, meta }`.
- Define timeout and retry behavior per tool.

## Testing and Evals

- Add unit tests for deterministic logic.
- Add integration tests for tool and adapter boundaries.
- Add task-level evals for model behavior regressions.
- Run `make lint` and `make test` before merging.

