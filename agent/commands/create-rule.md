---
title: Create Rule
name: create-rule
type: command
compatible_tools: [cursor, copilot, claude]
description: "Author exactly one rule file for Cursor, GitHub Copilot, or Claude Code. Interviews user for platform(s), application mode, and reference docs to link instead of inlining."
metadata:
  author: "@skearney"
  tags: [cursor-rules, copilot-instructions, claude-md, authoring, conventions]
---

# Create Rule

Produce exactly one rule file for one or more of: **Cursor**, **GitHub Copilot**, or **Claude Code**. Four interview questions are mandatory: target **platform(s)** (and **repo vs user scope**), **application mode**, and whether to **link out to existing reference docs** instead of inlining their content.

## Hard rules

1. **One rule per invocation.** If the user describes multiple distinct concerns, surface that and ask which one to do first. Suggest re-invoking the command for the others.
2. **Always ask the four required questions** (platform + scope, application mode, references). Never infer them silently.
3. **Link references, never inline them.** When the user supplies reference paths, the rule body must cite them and instruct the agent to Read them on demand. Do not paste content from a reference into the rule.
4. **Verify reference paths exist** before writing them into the rule. If a path is missing or ambiguous, ask the user to correct it.
5. **Keep the rule body small.** Cursor / Copilot path-scoped: under 50 lines. Claude `CLAUDE.md` and merged files: under 200 lines (Claude's documented adherence cliff). Push overflow into linked references or split into a follow-up rule.
6. **Read the [Platform-specific rule formats](#platform-specific-rule-formats) section** before writing files — that is the source of truth for per-platform paths and frontmatter.

## Workflow

### 1. Ask the target platform(s) (REQUIRED)

Ask the user to pick one or more (multi-select):

- **Cursor** — `.cursor/rules/*.mdc` (and optional root `AGENTS.md`)
- **GitHub Copilot** — `.github/copilot-instructions.md` or `.github/instructions/*.instructions.md`
- **Claude Code** — root `CLAUDE.md`, `.claude/rules/*.md`, or `~/.claude/CLAUDE.md`

If the user picks more than one, the same rule body will be written to one file per platform.

### 2. Ask the application mode (REQUIRED)

Three modes. Mapping per platform:

| Mode | Cursor | Copilot | Claude |
|------|--------|---------|--------|
| **Always-on** | `.mdc` + `alwaysApply: true` | `.github/copilot-instructions.md` (append) | Root `CLAUDE.md` (append) or `.claude/rules/*.md` |
| **File-scoped** | `.mdc` + `globs: <pattern>` | `.github/instructions/<slug>.instructions.md` + `applyTo: <pattern>` | `.claude/rules/<slug>.md` + `paths: [<pattern>]` |
| **Agent-requestable** | `.mdc` + `description:` only | **Not supported** — propose fallback | **Not supported** — propose fallback |

If **File-scoped**, ask for the glob pattern(s). Push for specificity (e.g. `systems/<domain>/apps/**/*.ts`, not `**/*`).

If **Agent-requestable** and the user picked Copilot or Claude:

- Surface the limitation.
- Offer the two fallbacks (file-scoped if the trigger maps to file patterns, otherwise always-on).
- Confirm with the user before proceeding.

### 3. Ask for repo vs user scope

Only relevant for Cursor (`~/.cursor/rules/` vs `<repo>/.cursor/rules/`) and Claude (`~/.claude/CLAUDE.md` vs `<repo>/CLAUDE.md` vs `<repo>/CLAUDE.local.md`). Copilot rules are repo-only — skip this question for Copilot.

### 4. Capture purpose and slug

- One-line **purpose** → becomes `description` (Cursor) or the section heading body (Copilot/Claude).
- Kebab-case **slug** → becomes the filename. Reject snake_case or PascalCase.

### 5. Gather rule content

Ask the user for the actual directives. Encourage:

- **Imperative voice** ("use X", "do not Y").
- **Concrete examples** (good vs bad code blocks) for fragile patterns.
- Removing anything the agent already knows — the context window is a public good.

### 6. Ask about reference documents (REQUIRED)

Ask: *"Are there existing reference documents or files this rule should link to instead of inlining their content?"*

If **yes**:

1. Collect absolute paths or repo-relative paths.
2. Verify each path exists (Read or `ls`). If missing, ask for correction.
3. Add a `## When to read more` section to the rule body:

   ```markdown
   ## When to read more

   Read these on demand for full detail:
   - `<path>` — <one-sentence reason>
   - `<path>` — <one-sentence reason>
   ```

4. Do **not** paste content from those files into the rule.

For **Claude only**, also offer the `@path/to/file.md` import syntax. Warn the user that imports load at launch and **do not reduce context size** — only the plain "Read on demand" pattern actually keeps context small. Default to the plain pattern unless the user explicitly wants the import.

### 7. Write the rule

Read the [Platform-specific rule formats](#platform-specific-rule-formats) section below for the exact frontmatter and skeleton for each chosen platform. Then write the file(s):

- One file per platform if the user picked multiple.
- Append to existing `copilot-instructions.md`, `CLAUDE.md`, or `AGENTS.md` rather than overwriting.
- Use the slug from Step 4 for new files.

### 8. Verify

- Confirm each file exists at the expected path.
- Show the final rendered rule(s) back to the user. For new files, show the full file. For append operations (e.g. `copilot-instructions.md`, `CLAUDE.md`, `AGENTS.md`), show only the newly appended section.
- Echo any reference paths embedded so the user can sanity-check them.
- For multi-platform output, confirm the body is identical across files (only frontmatter / location differs).

## Anti-patterns

- Inlining reference doc content "for convenience" — defeats the size benefit.
- Choosing platform, mode, or reference handling silently — always ask.
- Producing more than one rule in a single invocation.
- Vague globs (`**/*`) for rules that are clearly file-type or domain specific.
- Silently downgrading agent-requestable to always-on for Copilot/Claude — surface the limitation and confirm the fallback.
- Long preambles before the actual directive — lead with the action.
- Restating things the model already knows (basic language syntax, common library APIs).
- Using Claude's `@import` syntax to "save context" — it does not; it loads at launch.

## Platform-specific rule formats

Per-platform file paths, frontmatter, and reference-linking syntax. Read this when writing the rule file in Step 7 of the workflow.

### Cursor

#### File paths

- Workspace: `<repo>/.cursor/rules/<slug>.mdc`
- User: `~/.cursor/rules/<slug>.mdc`
- Optional: append a section to root `AGENTS.md` (no frontmatter — heading + body only).

#### Skeletons

**Always-on**

```markdown
---
description: <one-line purpose>
alwaysApply: true
---

# <Title>

<Body — under 50 lines>
```

**File-scoped (globs)**

```markdown
---
description: <one-line purpose>
globs: <pattern>
alwaysApply: false
---

# <Title>

<Body>
```

**Agent-requestable (description-triggered)**

```markdown
---
description: <description that names the trigger scenario, e.g. "TypeScript error handling for Koa APIs">
---

# <Title>

<Body>
```

#### Reference linking

No native import. Use a `## When to read more` section listing paths and tell the agent to Read them on demand.

### GitHub Copilot

#### File paths

- Repo-wide: `.github/copilot-instructions.md` (single file, no frontmatter; append a section if it already exists).
- Path-scoped: `.github/instructions/<slug>.instructions.md` with `applyTo:` frontmatter.
- Also recognised: root `AGENTS.md` (lower priority than the above two).

#### Skeletons

**Repo-wide** (`.github/copilot-instructions.md`)

```markdown
# <Title>

<Body>
```

No frontmatter. If the file already exists, append a new `# <Title>` section rather than overwriting.

**Path-scoped** (`.github/instructions/<slug>.instructions.md`)

```markdown
---
applyTo: "<glob pattern, e.g. **/*.test.ts>"
---

# <Title>

<Body>
```

The glob must be quoted. Multiple patterns: `applyTo: "**/*.ts, **/*.tsx"`.

#### Agent-requestable mode

Not natively supported — Copilot does not fetch instructions on demand based on a description. Fallbacks:

- Convert to **path-scoped** (`applyTo:`) if the trigger maps to file patterns.
- Convert to **repo-wide** if it should always apply.
- If neither fits, surface the limitation to the user and ask which fallback to take.

#### Reference linking

No native import. Use a `## When to read more` section listing paths and tell the agent to Read them on demand.

### Claude Code

#### File paths

- Repo-wide: root `CLAUDE.md` (committed, shared with team), or `.claude/rules/<slug>.md` (no `paths` frontmatter — loads at launch).
- User-global: `~/.claude/CLAUDE.md`.
- Personal-local (gitignored): `CLAUDE.local.md` at project root.
- Path-scoped: `.claude/rules/<slug>.md` with `paths:` frontmatter.

#### Skeletons

**Repo-wide** (root `CLAUDE.md`, append a section)

```markdown
## <Title>

<Body>
```

If `CLAUDE.md` does not exist, create it; otherwise append. No frontmatter at the top of `CLAUDE.md` itself.

**Modular always-on** (`.claude/rules/<slug>.md`)

```markdown
# <Title>

<Body>
```

No frontmatter — loads at every session launch.

**Path-scoped** (`.claude/rules/<slug>.md`)

```markdown
---
paths:
  - "<glob pattern>"
  - "<another glob if needed>"
---

# <Title>

<Body>
```

`paths` is a YAML list. Each entry is a glob pattern. The rule loads only when Claude works with matching files.

#### Agent-requestable mode

Not natively supported — Claude does not fetch rule files on demand based on a description. Fallbacks:

- Convert to **path-scoped** (`.claude/rules/*.md` with `paths:`) if the trigger maps to file patterns.
- Convert to **modular always-on** if it should always apply.
- For genuinely on-demand procedural knowledge, recommend the user create a Claude **skill** (`.claude/skills/`) instead — but that is out of scope for this rule-creation command.

#### Reference linking

Claude supports `@path/to/file.md` import syntax inside `CLAUDE.md` (and any rule file). Important caveat: imports are expanded **at launch**, so they help organisation but **do not reduce context size**.

To genuinely reduce context, prefer one of:

1. A `## When to read more` section that lists paths in plain text and tells the agent to Read them on demand (works the same as Cursor/Copilot).
2. Splitting the rule into a path-scoped `.claude/rules/*.md` so it only loads when relevant files are open.

Use `@path/...` import only when the user explicitly wants the linked file pulled in at launch (e.g. consolidating an existing `AGENTS.md` into `CLAUDE.md`).

### Multi-platform output

If the user picks more than one platform in a single invocation, produce one file per platform using each platform's skeleton. Keep the rule body identical across files; only frontmatter and file location change.
