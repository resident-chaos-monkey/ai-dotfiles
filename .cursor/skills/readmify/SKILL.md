---
name: readmify
description: Generate or update a well-structured README.md by analyzing the codebase and using the bundled template. Use when the user asks to create or update a README, or asks to "readmify" the project.
type: skill
metadata:
  tags: [readme, documentation, template]
---

# Readmify

Generate or update a README.md using the bundled template and guide.
- `assets/README-TEMPLATE.md` — structure and placeholders
- `assets/README-TEMPLATE-GUIDE.md` — how to fill each section

## Critical rule: preserve existing content

- **Never remove** existing README content.
- If `README.md` exists: keep all content; restructure to match template sections; move non-matching content to "Additional Information" at the bottom.
- Only ask for information that is not in the existing README or codebase.

## Update strategy (when README.md exists)

1. **Extract version**: Find `<!-- readme_version: X.X.X -->` at the top.
2. **Choose mode**:
   - **Version matches template** → Content Refresh: only update content affected by codebase changes; do not change structure, section order, or headings.
   - **Version differs** → Template Update: compare current structure to template, add/rename/remove sections and update version tag, then apply content updates; move content from removed sections to "Additional Information."
   - **No version tag** → Full Generation: produce a compliant README from scratch; move existing content into template sections or "Additional Information."

## Steps

### 1. Get template and guide

Use `assets/README-TEMPLATE.md` and `assets/README-TEMPLATE-GUIDE.md`.

### 2. Check version and strategy

See "Update strategy" above. In Content Refresh, only sync content with codebase reality (dependencies, setup, build, env). In Template Update, apply template changes first, then content. In Full Generation, fill template and preserve/move existing content.

### 3. Scan codebase

Infer from: `package.json`, `pom.xml`, `build.gradle`, `Gemfile`, `requirements.txt`, `Cargo.toml`, `go.mod`, etc.; framework configs; Docker/Kubernetes/Terraform; `.buildkite/`, `.github/workflows/`; env/API config; monorepo config (Nx, Lerna, Turborepo); `Makefile`, build scripts.

### 4. Ask only missing info

- **Content Refresh**: Usually no questions; only if new codebase elements need non-inferrable info.
- **Template Update**: Only for new sections from the template.
- **Full Generation**: e.g. team contact, CI badge ID, environment URLs, external service links.

If existing README or codebase has the answer, use it. When asking, use an answer sheet:

```answers
1. Question 1?


2. Question 2?


```

**Wait for user answers before generating.** Do not proceed to Step 5 until answers are provided when questions were asked.

### 5. Generate or update README

- **Content Refresh**: Same version tag; update only content that codebase changes affect; do not add/remove/reorder sections or change headings.
- **Template Update**: Set version tag to latest; apply template structure changes; then content updates; preserve unchanged content.
- **Full Generation**: Add `<!-- readme_version: X.X.X -->`; replace placeholders; move existing content into sections or "Additional Information"; remove instructional HTML comments (keep version tag); drop optional sections that don't apply; list ~6 technologies max; validate URLs.

### 6. Apply and summarize

- Write `README.md` in project root. Make changes **reviewable** (e.g. unified diff or before/after); state clearly that no existing content was removed (only moved if needed).
- Summarize by mode:
  - **Content Refresh**: Version unchanged; structure preserved; list content updates.
  - **Template Update**: Version X → Y; template changes applied; content updates; existing content preserved.
  - **Full Generation**: Sections added/updated/reformatted; content preserved/moved; key info filled; template version applied.

## What not to do

- Do not remove existing README content.
- In Content Refresh: do not change section order, hierarchy, or headings.
- Do not generate the README before the user provides answers when you asked questions.

## Example flows

- **New README**: Get template → analyze codebase → ask missing info → user answers → generate README.
- **Existing, same version**: Get template → detect matching version → scan codebase → update only affected content → structure unchanged.
- **Existing, old version**: Get template → compare structure → apply template changes and version tag → apply content updates → preserve existing content.
