# AGENTS.md templates

Pick a template based on what kind of repository you are documenting.

| Template | Use when |
|----------|----------|
| [`AGENTS-agent-project.md`](AGENTS-agent-project.md) | The repo **is** (or closely follows) this baseline: full agent-project layout with `docs/project-brief.md` orientation, `make sync-agents` / `make validate-agents` for distributing config to tool dirs, and a complete module-boundaries table (`agent/`, `src/`, `mcp/configs/`, `output/`). |
| [`AGENTS-standard.md`](AGENTS-standard.md) | A **general** codebase where you want agent-friendly instructions without assuming this baseline: shorter file, placeholder commands table, same constraints and reading/change strategy. |

Copy the chosen file to the target repo root as `AGENTS.md`, then fill in placeholders (commands, paths, and any project-specific tables).
