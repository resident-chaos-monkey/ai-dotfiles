---
name: handoff
description: >-
  Write a handoff document summarizing the current conversation so a fresh agent can continue the work. Use when the user types /handoff or asks to "hand off", "pass to another session", or "save context for a new agent".
type: skill
compatible_tools: [cursor, copilot, claude]
metadata:
  author: "@ltaranto"
  tags: [handoff, context, session, continuity]
---

# Handoff

Write a handoff document summarizing the current conversation so a fresh agent can continue the work.

## Before writing

Ask the user for the **absolute path** (directory or full filename) where the handoff document should be saved. Do not assume a location, do not default to the workspace, and do not reuse a path from a prior invocation. **Wait for their answer before proceeding.**

## Write the file

Once you have the path:

- If the user gave a **directory**, save as `<directory>/handoff-<YYYY-MM-DD>.md` (use today's date in local time).
- If the user gave a **file path**, use it exactly (add `.md` only if they omitted an extension and the path has no extension).
- **Create parent directories** if they do not exist.
- Write the full document using the structure in **Document structure** below.

## Completeness

The document MUST be contextually complete: a fresh agent reading only this file (plus any artifacts it references) should be able to resume the work without asking the user to re-explain anything. Assume the new agent has no access to, or memory of, this conversation.

## After saving

Print the final **absolute path** at the end of your response so the user can copy it.

## Required content

- Include a **Suggested skills** section that names skills the next agent should invoke (with brief rationale).
- Do not duplicate content already captured in other artifacts (PRDs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.
- Redact any sensitive information, such as API keys, passwords, or personally identifiable information.
- If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.

## Document structure

Use clear headings. Include only sections that apply.

```markdown
# Handoff: [short title]

## Goal for next session

[What the next agent should accomplish; incorporate user arguments if any]

## Current state

[What exists now — branch, PR, deployed state, tests passing/failing]

## Decisions and rationale

[Choices made and why; include rejected options when relevant]

## Work completed

[Bullets of done items with evidence paths]

## In progress / blocked

[Open tasks, blockers, unanswered questions]

## Next steps

[Ordered, actionable steps for the next agent]

## Key paths and commands

[Repos, files, branches, URLs, commands already run or to run]

## Suggested skills

- **skill-name** — when/why to invoke

## References

[Paths or URLs to PRDs, plans, ADRs, issues, PRs, commits — not duplicated prose]
```
