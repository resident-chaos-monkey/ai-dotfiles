# Prompt Templates

Reusable prompt templates for common workflows.

## How to use command prompts

Each file under `commands/` is a **standalone markdown prompt**. Invoke it in whatever way your tooling supports:

- **Paste** the file contents (or a section) into your coding-agent chat.
- **Map** the file to a slash command or custom command in your IDE (Cursor, Claude Code, etc.) if your client supports file-backed commands.
- **Include** the file in context with `@commands/<name>.md` (or your client’s equivalent) when you want the agent to follow that workflow.

There is no separate runner in this baseline — these are prompts you opt into per session.

## Included commands

| File | Description | Invocation |
|------|-------------|------------|
| `commands/code-review.md` | Review changes in the current branch against the base branch | Paste or @-include when starting a review pass |
| `commands/generate-agents-md.md` | Generate or update an `AGENTS.md` tailored to this repository | Paste or map to a “generate AGENTS” command |
| `commands/generate-rules.md` | Generate Cursor rules and Copilot instructions for this repository | Paste when bootstrapping editor rules |
| `commands/raise-pr.md` | Create or update a pull request from the current branch | Paste when preparing a PR description or checklist |
| `commands/test-and-fix.md` | Run tests, fix failures, then lint the codebase | Paste to drive a fix loop in the agent |
| `commands/skill-creator.md` | Create or update an agent skill with proper structure and validation | Paste when authoring a new `SKILL.md` |
| `commands/advisor-consult.md` | Template for the advisor model consultation (filled by `src/orchestration/advisor.py` at runtime) | Used by the advisor execution path, not pasted manually |
