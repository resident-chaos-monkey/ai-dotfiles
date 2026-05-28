---
title: Generate AGENTS.md
name: generate-agents-md
type: command
compatible_tools: [cursor, copilot, claude]
description: Generate an AGENTS.md file tailored to this repository for universal AI coding agent compatibility
metadata:
  tags: [agents, meta, repo-setup]
---

# Generate AGENTS.md

Generate an `AGENTS.md` file for this repository — a universal instruction file that AI coding agents read automatically before working on the codebase.

Unlike IDE-specific rules (Cursor `.mdc`, Copilot `.instructions.md`), AGENTS.md works across **all** major coding agents: GitHub Copilot, Cursor, Claude Code, Aider, Windsurf, Amp, and others. Most agents load it automatically at the start of every session.

The generated file should be **concise and high-signal** — every line costs context window tokens on every interaction.

## Inputs

Use the workspace repo contents as the source of truth.

If the user provided a focused task ("we mainly do X" or "this is a CDK infra repo"), incorporate it; otherwise infer intent from the repo.

## What to read (minimum)

Read enough files to produce a repo-specific AGENTS.md rather than a generic template. Prioritize:

- `README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`
- Package manager files: `package.json` / `pnpm-lock.yaml` / `yarn.lock` / `go.mod` / `requirements.txt` / `Cargo.toml` / `pom.xml` / `build.gradle`
- Workspace config: `pnpm-workspace.yaml`, `nx.json`, `turbo.json`, `lerna.json`
- Lint/format config: ESLint, Prettier, Biome, `.editorconfig`
- `tsconfig.json` / `tsconfig.build.json`
- Test config: Vitest / Jest config, `pytest.ini`, `Cargo.toml [dev-dependencies]`
- CI config: `.buildkite/`, `.github/workflows/`, `.gitlab-ci.yml`
- `Makefile`, `justfile`, `Taskfile.yml`
- `Dockerfile`, `docker-compose.yml`
- Infrastructure: `cdk.json`, `serverless.yml`, `terraform/`

If any of these don't exist, skip them and move on.

## Requirements (must follow)

### Evidence-driven, not generic
- Every section must be justified by something found in the repo.
- Prefer "Run `pnpm test` (Jest via skuba presets)" over "Run the test suite".
- If you cannot verify a detail, omit it or flag it as an assumption.

### Commands first
- Put setup and verification commands near the top of the file.
- Include flags and options, not just tool names.

### Concise — every token counts
- AGENTS.md is loaded into context on every interaction; bloat has a real cost.
- Use bullets and short sentences. No preamble or motivational text.
- One real code example beats three paragraphs of explanation.

### Safe-by-default
- Do not instruct agents to run destructive commands by default.
- Include explicit boundaries for what agents should never touch.

## Output contract (must follow)

Output **two sections** in this exact order.

### 1) Repo summary (brief — shown to the user, not included in AGENTS.md)
Present this to the user before the AGENTS.md content so they can verify the analysis is correct.
- Language(s), frameworks, package manager
- Test runner, lint/format tools, CI system
- Any notable architectural patterns (monorepo, Lambda, CDK, etc.)

### 2) AGENTS.md (ready to save)

Provide the full contents for `AGENTS.md` in the repository root. Write the file directly — no confirmation needed for new files. If an existing `AGENTS.md` is present, follow the "Existing AGENTS.md handling" section instead.

The file must be plain Markdown (no frontmatter). Structure it with these sections **in this order**. Only include sections you can justify from repo evidence:

#### Section: Setup
How to get the project running locally. Include exact commands.

```markdown
## Setup

- Install dependencies: `pnpm install`
- Build: `pnpm build`
```

#### Section: Commands
The commands an agent needs most often. Always include test, lint, and format commands. Include single-test and single-file variants where possible.

```markdown
## Commands

- Run all tests: `pnpm test`
- Run a single test file: `pnpm test -- --testPathPattern="<pattern>"`
- Lint: `pnpm lint`
- Format: `pnpm format`
- Type check: `pnpm tsc --noEmit`
```

#### Section: Tech stack
Specific technologies with versions where detectable. Be precise.

```markdown
## Tech stack

- **Runtime:** Node.js 20, TypeScript 5.x
- **Framework:** Express on AWS Lambda
- **Testing:** Jest
- **Package manager:** pnpm 9.x
```

#### Section: Project structure
A short tree of the key directories. Annotate what lives where. Only go one or two levels deep.

```markdown
## Project structure

- `src/` — application source code
  - `handlers/` — entry points
  - `services/` — business logic
- `infra/` — infrastructure config
```

#### Section: Code style
Only conventions that an agent would otherwise get wrong. Skip anything the linter already enforces automatically.

```markdown
## Code style

- Files: `camelCase.ts`; types/interfaces: `PascalCase`
- Use `import type` for type-only imports
- Run `make lint` before committing
```

#### Section: Testing
How tests are structured, where they live, and patterns to follow.

```markdown
## Testing

- Test files live next to source: `*.test.ts`
- Follow Arrange / Act / Assert structure
- Mock external services at the module level
- Test both success and error paths
```

#### Section: Git workflow
Branch and commit conventions the agent should follow.

```markdown
## Git workflow

- Do not push directly to `main`
- Run tests and lint before committing
```

#### Section: Boundaries
What the agent must never do, should ask about first, and should always do.

```markdown
## Boundaries

- **Never:** commit secrets, `.env` files, or credentials
- **Never:** modify lock files manually — run the package manager instead
- **Never:** add dependencies without being asked
- **Ask first:** before changing public APIs, CI config, or infrastructure
- **Ask first:** before running destructive commands
- **Always:** run tests after making changes
```

### Monorepo handling

If the repo is a monorepo, generate a **root** `AGENTS.md` with shared conventions and setup, then suggest (but don't create) nested `AGENTS.md` files for packages that have meaningfully different commands or conventions.

## Guidance for section selection

- **Always include**: Setup, Commands, Boundaries (highest-value sections for any agent).
- **Include if detectable**: Tech stack, Project structure, Code style, Testing, Git workflow.
- **Omit if no evidence**: don't generate a section you can't back with repo files.

## Existing AGENTS.md handling

If the repo already has an `AGENTS.md`:
1. Read it first.
2. Show the user what would change (additions, updates, removals).
3. Ask for confirmation before overwriting.
4. Preserve any custom sections the user added — append them at the end.

## Clarifying questions (only if necessary)

Ask at most **3** questions, and only if they materially change the generated content. Otherwise proceed with reasonable defaults and call them out as assumptions.
