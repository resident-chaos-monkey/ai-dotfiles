# AGENTS.md templates

Pick a template based on what kind of repository you are documenting.

| Template | Use when |
|----------|----------|
| [`AGENTS-agent-project.md`](AGENTS-agent-project.md) | The repo **is** (or closely follows) this baseline: full agent-project layout with orientation (`docs/project-brief.md`, context snapshot), `make sync-context` / `make validate-context`, and a complete module-boundaries table (`agent/`, `src/`, `mcp/`, `output/`, etc.). |
| [`AGENTS-standard.md`](AGENTS-standard.md) | A **general** codebase where you want agent-friendly instructions without assuming this baseline: shorter file, placeholder commands table, same constraints and reading/change strategy, **no** context-bundle workflow. |

Copy the chosen file to the target repo root as `AGENTS.md`, then fill in placeholders (commands, paths, and any project-specific tables).
