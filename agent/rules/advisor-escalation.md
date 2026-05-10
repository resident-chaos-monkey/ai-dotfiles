---
title: Advisor escalation criteria
name: advisor-escalation
type: rule
compatible_tools: [cursor, copilot, claude, windsurf, amp]
description: When the executor should call ask_advisor vs continuing alone
---

# Advisor escalation

Use the `ask_advisor` tool **only** for decisions that are hard to reverse, cross-cutting, or high-risk. Routine work must not trigger advisor calls.

## When to escalate (call `ask_advisor`)

- **Architecture** — choices that affect module boundaries, public APIs, or long-lived data contracts across multiple files or packages.
- **Ambiguous or conflicting requirements** — two plausible interpretations that would change which files or behaviours you implement.
- **Security or safety** — authn/authz, secret handling, injection surfaces, destructive operations, or policy-sensitive behaviour.
- **Subtle correctness** — concurrency, ordering, idempotency, or invariants that are easy to get wrong without careful review.
- **Irreversible or expensive rollback** — migrations, data loss, wide refactors, or dependency changes that are costly to undo.

## When not to escalate

- Single-file edits with obvious, low-risk implementations.
- Formatting, naming, or style that follows existing project conventions.
- Information you can verify locally (read file, run tests, check docs) without a judgement call.
- “I am unsure” without having listed concrete options and trade-offs — do that work first, then escalate if still blocked.

## Anti-patterns

- Using the advisor as a substitute for reading the codebase or running tests.
- Escalating every multi-file change — scope escalation to **decision** quality, not file count.
- Vague questions — always include **task context**, the **specific decision**, and **options already considered** (per the tool schema).
