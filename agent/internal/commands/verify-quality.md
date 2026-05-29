---
title: Verify prompt quality
name: verify-quality
type: command
compatible_tools: [cursor, copilot, claude]
description: "Meta: pass/fix review for an AI-Toolkit prompt or rule (hidden from CLI install UX)"
metadata:
  author: "@ltaranto"
  tags: [internal, quality, prompts, rules, review]
---
# Verify prompt quality

## How to use (selection first; file-read fallback)
1. Open the prompt/rule you want reviewed.
2. Select everything (`Cmd+A` / `Ctrl+A`).
3. Run the `verify-quality` command for your tool:
   - **Cursor**: `/verify-quality`
   - **GitHub Copilot**: `/verify-quality`

If the selection is not present in the inputs you receive, do **not** ask the user to paste content. Instead:
- ask for the file path (or infer it if the tool provides the current file), then read the file directly from the workspace; and
- if you still cannot access the file, only then ask the user to re-run with selection.

## What you will receive
Return a pass/fix report for the target prompt or rule, plus a short fix list.

## Inputs (required)
Prefer the selection as the target content. Do not ask the user to paste it.

- target name: <string> (prefer file path if available)
- target type: prompt | rule
- target content:
  - if selection is available: use the current selection
  - otherwise: read the file content from the workspace using the provided/inferred file path

```target
<use the current selection if present; otherwise use the file contents you read>
```

## Method
1. obtain the target content (selection first; otherwise read the file);
2. read the entire target content once;
3. determine whether the target behaves like a prompt or like a rule:
   - prompt: tells the assistant to perform a task and produce deliverables;
   - rule: constrains behaviour, policy, style, safety or process across tasks;
4. assess using the pass/fix criteria below;
5. report results using the output format;
6. if anything is fix, propose minimal edits that resolve it;
7. do not rewrite the whole target unless asked.

## Pass/fix criteria
Mark each item as pass or fix and include 1–3 sentences of evidence.

### 1) Clear job to do (goal, done definition, scope)
- for prompts: what to produce, where it goes, what done means;
- for rules: what behaviour is being constrained and when it applies.

### 2) Inputs and assumptions are explicit (what to read, what can be assumed)
- for prompts: repo files to read, required user inputs, allowed assumptions;
- for rules: what evidence is required before applying the rule, what is in-scope, what is out-of-scope.

### 3) Tool-agnostic core
Pass if it is usable across tools by default.
Fix if it hard-requires tool-only capabilities without matching `compatible_tools` or without a fallback.

### 4) No contradictions
Fix if the rule conflicts with itself, or if it will commonly conflict with other typical prompts or rules, for example "never ask questions" plus "ask clarifying questions".

### 5) Safe and reviewable changes
- for prompts: avoids destructive defaults, encourages preview or diff where appropriate;
- for rules: avoids blanket prohibitions that block normal work, and avoids instructions that cause risky behaviour.

### 6) Good clarification behaviour
Pass if it asks only for missing info and stops when it should.
For rules, pass if it says what to do when the rule cannot be applied due to missing context.

### 7) Output Contract is concrete
Interpret this differently by type:
- for prompts: output contract (file names, diff vs full file, summary format);
- for rules: compliance contract (how to demonstrate compliance, how to report violations, what the assistant should output when it detects a breach).

### Rule-only checks (apply only when target type is rule)
8) Enforceability
Pass if a reviewer can tell whether the rule was followed.
Fix if it is vague, subjective or cannot be verified from output, for example "be concise" with no measurable definition.

9) Scope and precedence
Pass if it clearly states when it applies, and what to do if it conflicts with a user request or another rule.
Fix if it is unclear whether it is global, prompt-specific or conditional.

10) Adapter resilience
Pass if tool-specific instructions are isolated and clearly labelled, and `compatible_tools` matches.
Fix if it mixes tool-specific behaviour into general rules without boundaries.

## Output format (must follow)

### Target
* name: <target name>
* type: <prompt|rule>

### Summary
* overall: pass | fix
* top issues: <up to three bullets>

### Checklist
1. clear job to do: pass|fix — <evidence>
2. inputs and assumptions: pass|fix — <evidence>
3. tool-agnostic core: pass|fix — <evidence>
4. no contradictions: pass|fix — <evidence>
5. safe and reviewable changes: pass|fix — <evidence>
6. clarification behaviour: pass|fix — <evidence>
7. output contract is concrete: pass|fix — <evidence>
8. enforceability (rules only): pass|fix|n/a — <evidence>
9. scope and precedence (rules only): pass|fix|n/a — <evidence>
10. adapter resilience (rules only): pass|fix|n/a — <evidence>

### Fixes (only if any item is fix)
List minimal changes as "before → after" bullets. Keep them small and local.

