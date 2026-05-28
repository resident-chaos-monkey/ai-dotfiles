# Developer Priming

Use this file for repository-specific implementation guidance. Replace the content below with your project's standards.

---

## Coding Standards

- Keep modules cohesive and dependency direction clear.
- Prefer pure functions in `src/core/` where possible.
- Isolate network/file side effects in adapters.

## Workflow

1. Read relevant context docs before coding.
2. Implement the smallest safe change.
3. Run lint/tests/evals relevant to your change.
4. Document behavior changes in docs or prompts.

## Testing Expectations

- Unit test deterministic logic.
- Integration test tool and orchestration boundaries.
- Add or update evals for user-visible model behavior changes.

## PR Expectations

- Include why the change exists.
- Include a minimal test plan.
- Note behavior, prompt, or tool contract changes explicitly.

