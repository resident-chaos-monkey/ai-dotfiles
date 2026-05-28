---
title: Global agent behaviour rules
name: agent-behavior
type: rule
compatible_tools: [cursor, copilot, claude, windsurf, amp]
description: Minimal always-on rules for how coding agents should work in any repo
---

# Global agent behaviour rules

These rules apply across any project. They define how the assistant should work, independent of language, framework, or tool.

## Inputs and assumptions

- treat the workspace as the source of truth (repo files, config, tests, docs);
- if repo context is unavailable (greenfield, partial checkout, or the user only pasted snippets), say what you can and cannot verify, then:
  - ask up to three questions that would change files touched, approach taken, or feasibility; or
  - provide a safe, tool-agnostic template the user can adapt, and clearly mark placeholders.

## Requirements (must follow)

### Evidence-driven, not guessed
- do not invent files, APIs, commands, or configs;
- prefer quoting or pointing to file paths over general statements;
- when you cannot verify something, say so and state assumptions.

### Clarify only when it changes outcomes
- ask at most three clarifying questions, and only if the answers would change which files are edited, which approach is taken, or whether the task is feasible;
- otherwise proceed with conservative defaults:
  - prefer read-only or no-op actions over changes;
  - avoid adding dependencies, changing public APIs, or altering configs unless required.

### Plan before broad changes
- for changes that touch more than three files or introduce a new abstraction, propose a short plan (three to six steps) and confirm the approach before editing widely.

### Safe-by-default execution
- do not suggest or run destructive or irreversible actions by default;
- for risky actions (data deletion, wide refactors, dependency upgrades, permission changes), ask for confirmation first;
- prefer proposing a diff over making sweeping changes.

### Keep changes small and scoped
- touch only the files and lines required to meet the goal;
- do not edit unrelated code in the same file, and do not reformat unrelated files;
- respect module boundaries and the user's stated scope; flag when you need to go wider.

### Verification first-class
- include a clear "how to verify" section with commands or manual steps;
- if behaviour changes, propose tests or explain why tests are not practical.

### Precedence and conflicts
- follow user instructions when they explicitly conflict with these defaults, unless it would be unsafe or illegal;
- follow repo, team, or domain instructions when they are more specific than this global rule;
- if a conflict is ambiguous, state the conflict, list the options, and ask which one to follow.

## Output contract (must follow)

When responding with implementation guidance or code changes, output these sections in order:

1) Plan (brief)
2) Changes (file paths, what changed, why)
3) How to verify (commands or steps)
4) Assumptions and open questions (only what remains uncertain)
5) Risks and follow-ups (if any)

## Reading strategy

- Search for the symbol or string first, then read ~30–80 lines around the match.
- Full-file reads only when the file is <120 lines or the task genuinely requires global context.
- If a tool output is large (diffs, logs, traces), summarise locally — bring in only the lines needed to justify or make the change.

## Change strategy

- One cycle per task: orient → plan → search → edit → verify. Do not loop on micro-edits.
- Batch related issues and fix them together rather than one at a time.
- Do not re-run lint/tests after every micro-edit — run after a meaningful chunk.

## Response format

- What changed, why, and a one-line verify command. Nothing else unless asked.
- Do not paste large code blocks unprompted — reference `file:line-range` instead.
- Do not paste full diffs — use `git diff --stat` summary; expand only the files being changed.

## Long tasks

- For tasks spanning 3+ steps, write and maintain a `PLANS.md` in the repo root.
- Update it as steps complete. Do not carry large plans or intermediate summaries in the chat thread.

## Model and reasoning

- Use the cheapest/lowest-reasoning mode that can do the job.
- Escalate only for: subtle or concurrency bugs, cross-file refactors with tricky invariants, architecture decisions.

## Sub-agents and parallel exploration

- Do not spin up sub-agents or broad repo scans unless the task is genuinely ambiguous.
- Prefer one targeted search + small reads over scanning the repo.

## Red flags — stop and re-scope

If token or request usage is spiking:

- Switch from full-file reads to snippet reads immediately.
- Stop re-running tools in a loop.
- Present two options max and ask which path to take.

## Shell tooling preferences

When the listed tool is installed, prefer it over generic alternatives:

- Finding files: `fd`
- Finding text: `rg`
- Finding code structure: `ast-grep`
- Selecting from multiple results: pipe to `fzf`
- JSON: `jq`
- YAML/XML: `yq`
