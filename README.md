# ai-dotfiles

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Cursor](https://img.shields.io/badge/Cursor-000000?style=flat&logo=cursor&logoColor=white)
![Claude Code](https://img.shields.io/badge/Claude_Code-D97757?style=flat&logo=anthropic&logoColor=white)

> Rules, skills, slash commands and MCP configuration for Cursor and Claude Code, kept in one repo and synced to any project or to every project on a machine.

You write each rule, skill and command once, in `agent/`. The `sync-agents` CLI writes copies in the format that each tool reads.

---

## How it works

```mermaid
flowchart LR
  subgraph source["Source: this repo"]
    agent["agent/<br/>rules, skills, commands, mcp"]
    selection[".agent-sync.json<br/>what goes where"]
  end
  profile(["DOTFILES_PROFILE"]) -.adds profile items.-> sync
  agent --> sync(["sync-agents sync"])
  selection --> sync

  subgraph project["One project"]
    cw[".cursor/rules, commands, skills"]
    clw[".claude/CLAUDE.md, commands, skills"]
    mw[".cursor/mcp.json, .mcp.json"]
  end
  subgraph machine["Every project on this machine"]
    cu["~/.cursor/plugins/local/sync-agents/rules<br/>~/.cursor/commands, skills"]
    clu["~/.claude/rules/*.md<br/>~/.claude/commands, skills"]
    mu["~/.cursor/mcp.json, ~/.claude.json"]
  end

  sync --> cw & clw & mw
  sync --> cu & clu & mu
```

`agent/` is the source of truth. `.agent-sync.json` selects the items for each scope. Sync generates every file on the right. Do not edit the generated files, because the next sync replaces them.

Marketplace skills follow a separate path. They are for personal machines only:

```mermaid
flowchart LR
  list["npx-skills.txt"] --> install(["make install-skills"])
  install --> store["~/.agents/skills/"]
  store --> agents["Claude Code and other agents<br/>(linked by npx skills)"]
  store -.symlink, personal sync only.-> cursor["~/.cursor/skills/"]
```

---

## Getting started

1. Clone the repo and install the CLI:

   ```bash
   git clone https://github.com/resident-chaos-monkey/ai-dotfiles.git
   cd ai-dotfiles
   make setup    # Python venv and CLI dependencies
   make hooks    # git hooks (needs betterleaks and pre-commit from Homebrew)
   make install  # builds the CLI and links sync-agents as a global command
   ```

2. If the machine is a personal machine, export `DOTFILES_PROFILE=personal` in your shell profile. On a work laptop, do not set it. [Machine profiles](#machine-profiles) explains the effect.
3. Sync into this repo and into your home folder:

   ```bash
   make sync-agents
   ```

4. To sync into a different project, run the global command from that project:

   ```bash
   cd ~/Code/some-project
   sync-agents sync
   ```

---

## Everyday workflow

1. Add or edit an item in `agent/`. The table below shows where each kind of item goes.
2. Add the item ID to the scopes that need it in `.agent-sync.json`.
3. Run `make doctor`. It finds unknown IDs, bad frontmatter and MCP files that do not parse. It changes nothing.
4. Run `make list-agents` to see each item and the scopes that it syncs to.
5. Run `make sync-agents`.

| Item | Location in `agent/` |
|------|----------------------|
| Rule | `agent/rules/<name>.md`. Frontmatter, globs and per-tool overrides are in [`agent/rules/README.md`](agent/rules/README.md). |
| Skill | `agent/skills/<name>/SKILL.md`. See [`agent/skills/README.md`](agent/skills/README.md). |
| Slash command | `agent/commands/<name>.md`. Create the folder first. No commands ship yet. |
| MCP server | `agent/mcp/mcp.dev.json` |

---

## Configuration

### `.agent-sync.json`

This file selects the items for each scope. It has one block for each scope and an optional `profiles` block:

```json
{
  "version": 1,
  "cursor":      { "rules": [], "commands": [], "skills": [], "mcp": ["*"] },
  "cursor-user": { "rules": ["agent-behavior", "code-conventions", "testing"] },
  "claude":      { "rules": [], "mcp": ["*"] },
  "claude-user": { "rules": [] },
  "profiles": {
    "personal": { "claude-user": { "rules": ["agent-behavior", "code-conventions", "testing"] } }
  }
}
```

Each list holds item IDs. An ID is the file name or the folder name without the extension. `"mcp": ["*"]` selects every server in `mcp.dev.json`. If a scope key is absent, sync does not touch that scope. If a scope key has empty lists, sync removes the files that it installed there before and writes no new files. It is safe to run `sync-agents sync` in a project that selects nothing.

### Scopes

| Scope | Where sync writes |
|-------|-------------------|
| `cursor` | `.cursor/` in the project |
| `cursor-user` | Rules go to `~/.cursor/plugins/local/sync-agents/rules/`. Cursor loads that local plugin in every project. It does not load rules from `~/.cursor/rules/`. Commands and skills go to `~/.cursor/`. |
| `claude` | `.claude/` in the project. Sync merges all the rules into one `.claude/CLAUDE.md`. |
| `claude-user` | `~/.claude/`. Each rule is a separate file in `~/.claude/rules/`. Claude Code loads that folder without an import. A rule with `globs` loads only for files that match. Sync does not edit `~/.claude/CLAUDE.md`. |

Sync merges MCP servers into the existing MCP files. It keeps servers that you added by hand. If no server in `mcp.dev.json` matches the selection, sync does not create or change an MCP file. If an MCP file is not valid JSON, sync stops and does not change the file.

### Machine profiles

A profile adds items on some machines only. When `DOTFILES_PROFILE` matches a key in `profiles`, sync adds the items in that key to the base selection. Items outside `profiles` sync on every machine.

This repo uses one profile, `personal`. Claude Code runs only on the personal laptop, so the Claude user rules are in `profiles.personal`. Marketplace skills are also personal only. In the output of `make list-agents`, `P` marks an item that the active profile adds.

---

## Marketplace skills

`npx-skills.txt` lists global skills from the skills marketplace, one `owner/repo@skill` on each line. The list holds the skills for the personal laptop: `mattpocock/skills`, `find-skills` and `simple-english`.

These skills install only when `DOTFILES_PROFILE=personal`. The personal dotfiles repo sets that variable in its gitignored `zsh/local.zsh`.

To install the skills:

1. Run `make install-skills`. `npx skills` installs each skill to `~/.agents/skills/` and links it for Claude Code and the other agents that it detects.
2. `npx skills` does not link skills into `~/.cursor/skills/`, the folder that Cursor reads. `make install-skills` and each personal sync add a symlink there for each listed skill.

To remove a skill:

1. Run `npx skills remove -g <skill>`. To remove it from one agent only, add `-a <agent>`, for example `-a claude-code`.
2. Delete its line from `npx-skills.txt`. If you do not, the next `make install-skills` installs it again.
3. Run `make sync-agents`. Sync removes the symlink in `~/.cursor/skills/`.

Some entries in `npx skills ls -g` do not belong in the list. An entry marked `Source: local` came from a different installer, such as `sync-agents`, an employer tool or `deja install`.

---

## Commands

### Use the configuration

| Command | What it does |
|---------|--------------|
| `make sync-agents` | Syncs into this repo and the home folder from `.agent-sync.json` |
| `sync-agents sync` | Syncs into the current project. Needs `make install`. |
| `make list-agents` | Shows each `agent/` item and its scopes, with the active profile applied |
| `make doctor` | Finds mistakes in `.agent-sync.json`, `agent/` frontmatter and MCP files. Changes nothing. |
| `make validate-agents` | Exits non-zero if a generated file is out of date. Changes nothing. |
| `make install-skills` | Installs `npx-skills.txt` and links the skills for Cursor. Personal profile only. |

### Develop this repo

| Command | What it does |
|---------|--------------|
| `make setup` | Creates `.venv` and installs the Python and CLI dependencies |
| `make hooks` | Installs a betterleaks secret scan and a `commit-msg` check. The check rejects commits co-authored by an AI coding agent (Cursor, Claude, Copilot, Codex, Aider, Devin, Jules, Gemini, Windsurf). |
| `make install` / `make uninstall` | Links or unlinks `sync-agents` as a global command |
| `make lint` | Runs ruff on `tests/` |
| `make test` | Runs pytest on `tests/` (empty for now), then the CLI tests (vitest) |
| `make test TEST=tests/path::node` | Runs one pytest target only |
| `make new NAME=../path` | Copies this repo as the start of a new project |

---

## Repo layout

```text
ai-dotfiles/
├─ agent/                   ← source of truth
│   ├─ mcp/
│   ├─ rules/
│   └─ skills/
├─ cli/                     ← sync-agents CLI (TypeScript) and its tests
├─ docs/                    ← architecture, conventions, priming
├─ scripts/                 ← setup, lint, test, new-project helpers
├─ tests/                   ← Python tests (empty)
├─ .agent-sync.json         ← what goes to each scope
├─ npx-skills.txt           ← marketplace skills for personal machines
├─ .claude/                 ← generated, do not edit
└─ .cursor/                 ← generated, do not edit
```

> **Coding agents:** read `AGENTS.md` instead of this file.
