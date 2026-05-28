---
name: summarize-file
description: Read a file and produce a concise, structured summary of its purpose, key components, and notable patterns. Use when asked to summarize or explain a file.
type: skill
compatible_tools: [cursor, claude]
metadata:
  tags: [reading, documentation, analysis]
---

# summarize-file

> **This is a filled example skill.** Copy this folder, rename it, and replace the content with your own skill logic.

## Purpose

Read a file and produce a concise, structured summary: what the file is for, its key sections or components, and any notable constraints or patterns worth knowing.

## Activation

Paste this skill into the conversation or `@`-include this file, then say:

> "Use the summarize-file skill to summarize `<path/to/file>`."

## Inputs

| Input | Required | Description |
|-------|----------|-------------|
| `file_path` | yes | Relative or absolute path to the file to summarize |
| `focus` | no | Optional topic to focus on (e.g., "error handling", "public API") |

## Steps

1. Read the file at `file_path`.
2. Identify the file's purpose from its name, header comments, and overall structure.
3. Extract the key sections or components (functions, classes, config keys, etc.).
4. Note any constraints, patterns, or non-obvious design decisions.
5. If `focus` is provided, emphasize that topic and minimize unrelated content.
6. Return the summary in the output format below.

## Output

```markdown
## Summary: <filename>

**Purpose:** <one sentence>

**Key components:**
- <component>: <one-line description>
- ...

**Notable patterns / constraints:**
- <pattern or constraint>
- ...

**Suggested follow-up reads:** (optional)
- <file> — <why>
```

## Quality checks

- Summary fits in ≤ 20 lines for a typical 100-line file.
- Never paste raw code blocks — describe, don't reproduce.
- If the file is generated (not hand-edited), say so in "Notable patterns".
