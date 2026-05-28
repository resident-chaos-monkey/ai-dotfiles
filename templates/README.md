# AGENTS.md templates

`AGENTS-standard.md` is for repositories where you want agent-friendly instructions without assuming the baseline's `agent/` + `make sync-agents` machinery (e.g. a sub-module inside a larger repo, or an unrelated codebase). It's a shorter, self-contained file with a placeholder commands table and inline reading/change/output guidance.

Repos derived from this baseline don't need a template — `make new` copies the root `AGENTS.md` as part of the project scaffold.

Copy the file to the target repo root as `AGENTS.md`, then fill in the placeholders (commands, paths, and any project-specific tables).
