---
title: Handoff
name: handoff
type: command
compatible_tools: [cursor, copilot, claude]
description: Write a handoff document summarizing the current conversation so a fresh agent can continue the work. Use when the user asks to "hand off", "pass to another session", or "save context for a new agent"
metadata:
  author: "@ltaranto"
  tags: [handoff, context, session, continuity]
---

# Handoff

Compact the current conversation into a handoff document for another agent to pick up.

**Run using the skill** — it defines path prompting, completeness requirements, redaction, and document structure:

- **[handoff / SKILL.md](../skills/handoff/SKILL.md)**

In **Cursor**, use `/handoff`. In **GitHub Copilot** or other clients without skills, open that `SKILL.md` and follow it as the source of truth.

**Arguments:** Optional text after the command describes what the next session should focus on; the skill tailors the document accordingly.
