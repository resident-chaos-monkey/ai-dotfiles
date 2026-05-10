---
title: Generate AI rules
name: generate-rules
type: command
compatible_tools: [cursor, copilot, claude]
description: Generate Cursor rules and Copilot instructions tailored to this repository
metadata:
  tags: [rules, meta, repo-setup]
---

> **Note:** In this baseline, the standard workflow is `make sync-agents` — it auto-distributes canonical `agent/rules/*.md` to `.cursor/rules/*.mdc`. Use this command only as a fallback when you need to create rules from scratch for a repo that does not yet have canonical `agent/rules/` files.

# Generate AI rules

Create a repository-specific rules/instructions set that makes AI assistance consistent and low-risk for this codebase.

Generates ready-to-save project files for both Cursor and Copilot:

- **Cursor**: a set of rule files under `.cursor/rules/*.mdc` (plus a `.cursorrules` fallback)
- **GitHub Copilot**: `.github/copilot-instructions.md`

If there is a meaningful difference between Cursor and Copilot capabilities, generate **both** and call out the differences.

## Inputs

Use the workspace repo contents as the source of truth.

If the user provided a focused task ("we mainly do X"), incorporate it; otherwise infer intent from the repo.

## What to read (minimum)

Read enough files to tailor the rules to the repo rather than emitting a generic template. Prioritize:

- `README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`
- `package.json` / `pnpm-lock.yaml` / workspace config
- lint/format config (ESLint/Prettier) and `tsconfig.json`
- test config (Vitest/Jest) and CI config if present (`.github/`, Buildkite, etc.)

If any of these don't exist, skip them and proceed.

## Requirements (must follow)

### Evidence-driven, not generic
- Prefer "do X because repo uses Y" over generic advice.
- When unsure, choose conservative defaults and flag assumptions.

### Keep it enforceable
- Rules must be checkable from output, diffs, or repo state.
- Avoid subjective rules ("write clean code") unless you define what "clean" means in concrete terms.

### Safe-by-default
- Do not instruct the assistant to run destructive commands by default.
- Prefer "propose a diff / ask for confirmation" for wide changes.

### Minimal but complete
- Target ~6–12 rules total, grouped into a few files (Cursor) and a single instructions file (Copilot).

## Output contract (must follow)

Output **three sections** in this exact order.

### 1) Repo summary (brief)
- Language(s), frameworks, package manager
- Test runner, lint/format tools
- Any key architectural constraints (from docs)

### 2) Cursor rules (ready to save)

Provide:

1. A proposed directory layout (filenames) under `.cursor/rules/`
2. The full contents for each `.mdc` file
3. A `.cursorrules` fallback containing the same guidance condensed into one file

**Cursor `.mdc` format:**
Each file must be Markdown and start with YAML frontmatter using this shape (omit fields you cannot justify):

```md
---
description: <one line>
globs:
  - "<glob patterns this rule applies to>"
alwaysApply: <true|false>
---

<the rule content>
```

Guidance:
- Use `alwaysApply: true` only for truly global rules.
- Use `globs` to scope rules (e.g., `**/*.ts`, `**/*.test.ts`, `docs/**`).
- Keep each file focused on one theme (coding style, testing, docs, commands/permissions, etc.).

### 3) GitHub Copilot instructions (ready to save)

Provide the full contents for `.github/copilot-instructions.md`.

Guidance:
- Keep it tool-agnostic and repo-specific.
- Use short, scannable headings and bullets.
- Include "how to behave when context is missing" and "how to propose changes safely".

## Suggested rule themes (choose what fits this repo)

Only include themes you can justify from repo evidence:

- **Project context**: what this repo is, what it ships, where "source of truth" docs live
- **Code conventions**: language settings, module style, naming, lint/format expectations
- **Testing**: preferred framework, test structure, when to add tests vs not
- **Commands & safety**: when to run scripts; confirmation requirements for risky actions
- **Docs**: how to update docs/readmes when behaviour changes
- **PR / change hygiene**: small diffs, clear commit/PR messaging (if repo enforces it)

## Clarifying questions (only if necessary)

Ask at most **3** questions, and only if they materially change what rules you generate. Otherwise proceed with reasonable defaults and call them out as assumptions.
