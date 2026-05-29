---
title: Verify skill quality
name: verify-skill-quality
type: command
compatible_tools: [cursor, copilot, claude]
description: "Meta: pass/fix review for an AI-Toolkit skill (hidden from CLI install UX)"
metadata:
  author: "@ltaranto"
  tags: [internal, quality, skills, review]
---
# Verify skill quality

## How to use
1. Open the skill's `SKILL.md` you want reviewed.
2. Select everything (`Cmd+A` / `Ctrl+A`).
3. Run the `verify-skill-quality` command for your tool:
   - **Cursor**: `/verify-skill-quality`
   - **GitHub Copilot**: `/verify-skill-quality`

If the selection is not present in the inputs you receive, do **not** ask the user to paste content. Instead:
- ask for the skill directory path (or infer it if the tool provides the current file), then read `SKILL.md` and any referenced files directly from the workspace; and
- if you still cannot access the file, only then ask the user to re-run with selection.

## What you will receive
Return a pass/fix report for the target skill, plus a short fix list.

## Inputs (required)
Prefer the selection as the target content. Do not ask the user to paste it.

- target skill directory: `<path>` (infer from SKILL.md location)
- target content:
  - if selection is available: use the current selection
  - otherwise: read SKILL.md and scan the skill directory

```target
<use the current selection if present; otherwise use the file contents you read>
```

## Method
1. obtain the target content (selection first; otherwise read SKILL.md from the skill directory);
2. scan the skill directory for bundled resources (`scripts/`, `references/`, `assets/`);
3. read the full SKILL.md content;
4. assess using the pass/fix criteria below;
5. report results using the output format;
6. if anything is fix, propose minimal edits that resolve it;
7. do not rewrite the entire skill unless asked.

## Pass/fix criteria
Mark each item as pass or fix and include 1–3 sentences of evidence.

### 1) Should this be a skill?
- pass if the content provides persistent domain expertise used across many different requests, or requires bundled resources (scripts, references, assets) that benefit from progressive disclosure
- fix if the content is a discrete task with a clear deliverable and defined end — that should be a command instead
- fix if the only bundled resources are small enough to inline (<150 lines total) and no scripts or assets are needed

### 2) Frontmatter completeness
- `name` is present, kebab-case, matches the directory name
- `description` is present, clearly explains what the skill does AND when to use it (trigger conditions)
- `type: skill` is set
- no extraneous frontmatter fields

### 3) Description triggers
- description includes specific scenarios, file types, keywords, or tasks that should trigger the skill
- a general-purpose agent reading only the description could determine when to invoke this skill
- fix if the description only says what the skill does but not when to use it

### 4) Conciseness and token efficiency
- SKILL.md body is under 500 lines
- information is not duplicated between SKILL.md and reference files
- no verbose explanations of things the agent already knows
- challenge: "Does this paragraph justify its token cost?"

### 5) Progressive disclosure
- detailed or variant-specific content is split into `references/` files, not inlined in SKILL.md
- SKILL.md references bundled files with clear descriptions of when to read them
- reference files are one level deep (no nested references from references)

### 6) Appropriate degrees of freedom
- instructions match the task's fragility: strict for error-prone operations, flexible for context-dependent ones
- scripts are used for deterministic/repetitive tasks; text instructions for judgment-based tasks
- not over-specified (rigid templates for creative tasks) or under-specified (vague guidance for fragile operations)

### 7) Bundled resources are justified
- every file in `scripts/`, `references/`, and `assets/` serves a clear purpose
- no placeholder or example files that should have been removed
- scripts are tested or testable
- reference files are referenced from SKILL.md with guidance on when to read them

### 8) Skill structure and organization
- follows one of the recognized structural patterns (workflow-based, task-based, reference/guidelines, capabilities-based)
- sections are logically ordered
- no extraneous documentation files (README.md, CHANGELOG.md, etc.)

### 9) Actionable instructions
- instructions use imperative/infinitive form
- steps are concrete and executable, not vague guidance
- when applicable, includes examples with realistic user requests

### 10) File hygiene
- `scripts/` contains only allowed extensions (ts, js, py, sh, bash, md)
- `references/` contains only markdown files
- `assets/` contains only allowed extensions (png, jpg, jpeg, gif, svg, json, csv, txt, md)
- no files that should be excluded (LICENSE, README, etc.)

### 11) Validation readiness
- skill passes `pnpm validate` structural checks
- directory name matches frontmatter `name`
- no TODO placeholders left in SKILL.md

## Output format (must follow)

### Target
* skill: `<skill-name>`
* directory: `<path>`

### Summary
* overall: pass | fix
* top issues: <up to three bullets>

### Checklist
1. should this be a skill: pass|fix — <evidence>
2. frontmatter completeness: pass|fix — <evidence>
3. description triggers: pass|fix — <evidence>
4. conciseness and token efficiency: pass|fix — <evidence>
5. progressive disclosure: pass|fix — <evidence>
6. appropriate degrees of freedom: pass|fix — <evidence>
7. bundled resources are justified: pass|fix — <evidence>
8. skill structure and organization: pass|fix — <evidence>
9. actionable instructions: pass|fix — <evidence>
10. file hygiene: pass|fix — <evidence>
11. validation readiness: pass|fix — <evidence>

### Fixes (only if any item is fix)
List minimal changes as "before → after" bullets. Keep them small and local.
