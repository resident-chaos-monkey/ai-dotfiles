# ai-dotfiles

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Grok Build](https://img.shields.io/badge/Grok_Build-000000?style=flat)
[![checks](https://github.com/resident-chaos-monkey/ai-dotfiles/actions/workflows/checks.yml/badge.svg)](https://github.com/resident-chaos-monkey/ai-dotfiles/actions/workflows/checks.yml)
![Claude Code](https://img.shields.io/badge/Claude_Code-D97757?style=flat&logo=anthropic&logoColor=white)

> Rules, skills, slash commands and MCP configuration for Grok Build and Claude Code, kept in one repo and synced to any project or to every project on a machine.

**Grok Build.** Cursor was renamed Grok Build on 30 November 2026. Grok Build has two surfaces: the **desktop app** (the Agents Window, formerly Cursor) and the **CLI** (`grok`, the terminal UI). They read partly different folders, so the `grok` scopes write to both:

| | Desktop app | CLI | sync-agents writes |
|---|---|---|---|
| Rules | `.cursor/rules/*.mdc` (frontmatter applies) | `.grok/rules/*.md`, `~/.grok/AGENTS.md` (frontmatter ignored) | both forms |
| Skills | `.agents/skills`, `.cursor/skills`, `.claude/skills` | `.agents/skills`, `.claude/skills`, `.cursor/skills` | `.agents/skills`, read by both |
| Commands | `~/.cursor/commands` | none; a skill runs as `/<name>` | a skill with `disable-model-invocation: true` |
| MCP | `.cursor/mcp.json` | `config.toml`, and `.cursor/mcp.json` for compatibility | `.cursor/mcp.json`, read by both |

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
    gw[".cursor/rules/*.mdc, .grok/rules/*.md<br/>.agents/skills, .cursor/mcp.json"]
    clw[".claude/CLAUDE.md, commands, skills<br/>.mcp.json"]
  end
  subgraph machine["Every project on this machine"]
    gu["~/.cursor/plugins/local/sync-agents/rules<br/>~/.grok/AGENTS.md (managed block)<br/>~/.agents/skills, ~/.cursor/mcp.json"]
    clu["~/.claude/rules/*.md, commands, skills<br/>~/.claude.json"]
  end

  sync --> gw & clw
  sync --> gu & clu
```

`agent/` is the source of truth. `.agent-sync.json` selects the items for each scope. Sync generates every file on the right. Do not edit the generated files, because the next sync replaces them.

Marketplace skills follow a separate path. They are for personal machines only:

```mermaid
flowchart LR
  list["npx-skills.txt"] --> install(["make install-skills"])
  install --> store["~/.agents/skills/"]
  store --> grok["Grok Build desktop and CLI<br/>(read ~/.agents/skills directly)"]
  store --> claude["Claude Code<br/>(linked into ~/.claude/skills by npx skills)"]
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

2. Copy `.env.example` to `.env`. If the machine is a personal machine, set `DOTFILES_PROFILE=personal` in it. On a work laptop, leave it empty. `.env` is gitignored, so the value stays on this machine. [Machine profiles](#machine-profiles) explains the effect.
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
  "grok":        { "rules": [], "commands": [], "skills": [], "mcp": [] },
  "grok-user":   { "rules": ["agent-behavior", "code-conventions", "testing"] },
  "claude":      { "rules": [], "mcp": [] },
  "claude-user": { "rules": [] },
  "profiles": {
    "personal": { "claude-user": { "rules": ["agent-behavior", "code-conventions", "testing"] } }
  }
}
```

Each list holds item IDs. An ID is the file name or the folder name without the extension. `"mcp": ["*"]` selects every server in `mcp.dev.json`; this repo selects none, so a new server syncs only where you name it. If a scope key is absent, sync does not touch that scope. If a scope key has empty lists, sync removes the files that it installed there before and writes no new files. It is safe to run `sync-agents sync` in a project that selects nothing.

### Scopes

| Scope | Where sync writes |
|-------|-------------------|
| `grok` | Grok Build, in the project. Rules: `.cursor/rules/<id>.mdc` for the desktop app and `.grok/rules/<id>.md` for the CLI. Skills: `.agents/skills/<id>/`. Commands: `.agents/skills/<id>/SKILL.md` (see below). MCP: `.cursor/mcp.json`. |
| `grok-user` | Grok Build, every project. Rules: `~/.cursor/plugins/local/sync-agents/rules/<id>.mdc`, a local plugin the desktop app loads everywhere (it has no file-based user rules), and a block between `<!-- sync-agents:begin -->` and `<!-- sync-agents:end -->` in `~/.grok/AGENTS.md` for the CLI; text outside the block is kept. Skills and commands: `~/.agents/skills/<id>/`. MCP: `~/.cursor/mcp.json`. |
| `claude` | `.claude/` in the project. Sync merges all the rules into one `.claude/CLAUDE.md`. MCP: `.mcp.json`. |
| `claude-user` | `~/.claude/`. Each rule is a separate file in `~/.claude/rules/`. Claude Code loads that folder without an import. A rule with `globs` loads only for files that match. Sync does not edit `~/.claude/CLAUDE.md`. MCP: `~/.claude.json`. |

Notes on the `grok` scopes:

- **Rule frontmatter.** The desktop app applies `description`, `globs` and `alwaysApply`; a `grok:` block in a rule overrides them for it. The CLI ignores frontmatter, so a rule with `globs` loads in every CLI session (`make doctor` warns).
- **Commit `.cursor/rules/` and `.agents/skills/`.** Grok Bot and Grok Build cloud agents work on a clone of the repo, so they see only committed rules and skills. Commit both folders, with their `.cursor/.sync-agents.json` and `.agents/.sync-agents.json` manifests, which let sync remove what you deselect in any clone. Keep the rest of `.cursor/` ignored (for example `.cursor/mcp.json`, which can hold server settings). `.grok/rules/` can stay ignored: it is for the local CLI, and cloud agents read `.cursor/rules`. `make doctor` warns when a project ignores either folder. Example `.gitignore`: `.cursor/*`, `!.cursor/rules/`, `!.cursor/.sync-agents.json`.
- **Shared skills folder.** `.agents/skills` also holds skills that other tools installed, such as marketplace skills. Sync tracks what it installed, removes only those, and refuses to overwrite a skill folder it did not create.
- **Commands become skills.** The CLI has no commands folder, so each command is written as a skill with `name`, `description` and `disable-model-invocation: true`, which both surfaces run only as `/<name>`. A command needs a `description` and a lowercase-hyphenated file name, and cannot share an id with a selected skill.
- **Loading twice.** Both surfaces also read Claude Code's skill folders, and the CLI reads Claude Code's MCP config by default. A skill or server selected for both `grok` and `claude` at the same level loads twice (`make doctor` warns). Select it for `claude` alone if Claude Code needs it too.
- Run `grok inspect` in a project to see which rules the CLI loaded.

Sync merges MCP servers into the existing MCP files. It keeps servers that you added by hand. If no server in `mcp.dev.json` matches the selection, sync does not create or change an MCP file. If an MCP file is not valid JSON, sync stops and does not change the file.

### When I use MCP

`mcp.dev.json` is empty on purpose. A server belongs in the project that needs it, not on every machine.

| Need | Choice | Examples |
|------|--------|----------|
| The service has a good CLI | CLI with its own login | `gh`, `docker`, `kubectl`, `dbt` |
| A repeatable process | Skill | `stress-review` |
| Behaviour that always applies | Rule | `agent-behavior` |
| A hosted service with no good CLI | MCP, set up in that project | Notion, TradingView |
| Search across past agent sessions | MCP, personal machines only | deja |

CLIs come first because they add no tool listings to the agent's context, and people and scripts can use them too.

### Machine profiles

A profile adds items on some machines only. When `DOTFILES_PROFILE` matches a key in `profiles`, sync adds the items in that key to the base selection. Items outside `profiles` sync on every machine.

Sync reads `DOTFILES_PROFILE` from the repo's gitignored `.env` file. A `DOTFILES_PROFILE` exported in your shell overrides the file. The global `sync-agents` command reads the same `.env`, because it finds this repo from its own install location.

This repo uses one profile, `personal`. Claude Code runs only on personal machines, so the Claude Code user rules are in `profiles.personal`; Grok Build gets the same rules on every machine. Marketplace skills are also personal only. In the output of `make list-agents`, `P` marks an item that the active profile adds.

---

## Marketplace skills

`npx-skills.txt` lists global skills from the skills marketplace, one `owner/repo@skill` on each line. The list holds the skills for the personal laptop: `mattpocock/skills`, `find-skills`, `simple-english`, and three from `obsidianmd/obsidian-skills`: `obsidian-markdown`, `obsidian-bases` and `obsidian-cli`.

These skills install only when `DOTFILES_PROFILE=personal`, set in `.env` or exported in your shell (see [Machine profiles](#machine-profiles)).

To install the skills:

1. Run `make install-skills`. `npx skills` installs each skill to `~/.agents/skills/`, which both Grok Build surfaces read directly, and links it into `~/.claude/skills/` for Claude Code.

`make install-skills` installs only the skills that are not yet in `~/.agents/skills/`. It does not change the skills you already have, so adding one skill does not also pull upstream changes to the rest. To get those changes, run `make update-skills`.

To update the installed skills:

1. Run `make update-skills`.

The `Makefile` pins the version of the `skills` tool in `SKILLS_CLI`, so every machine runs the same version and npx never asks to download it. You do not need to install `skills` globally. To move to a newer version of the tool, change `SKILLS_CLI`, run `make update-skills`, and commit the change. To run the tool by hand, use the same version, for example `npx -y skills@1.10.1 ls -g`.

To remove a skill:

1. Run `npx skills remove -g <skill>`. To remove it from one agent only, add `-a <agent>`, for example `-a claude-code`.
2. Delete its line from `npx-skills.txt`. If you do not, the next `make install-skills` installs it again.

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
| `sync-agents profile` | Prints the active machine profile, or nothing when none is set. `make install-skills` uses it. |
| `make validate-agents` | Exits non-zero if a generated file is out of date. Changes nothing. |
| `make install-skills` | Installs the skills in `npx-skills.txt` that are not yet in `~/.agents/skills/`. Personal profile only. |
| `make update-skills` | Updates the installed global skills to their latest versions. Personal profile only. |

### Develop this repo

GitHub Actions runs `make setup`, `make lint`, `make test` and `make doctor` after each push to `main`, and once a month.

| Command | What it does |
|---------|--------------|
| `make setup` | Creates `.venv` and installs the Python and CLI dependencies |
| `make hooks` | Installs a betterleaks secret scan and a `commit-msg` check. The check rejects commits co-authored by an AI coding agent (Grok Build, Cursor, Claude, Copilot, Codex, Aider, Devin, Jules, Gemini, Windsurf). |
| `make install` / `make uninstall` | Links or unlinks `sync-agents` as a global command |
| `make lint` | Runs ShellCheck on `scripts/` and ruff on `tests/`. Needs `shellcheck` (`brew install shellcheck`). |
| `make test` | Runs pytest on `tests/` (empty for now), then type-checks the CLI (`pnpm typecheck`) and runs its tests (vitest) |
| `make test TEST=tests/path::node` | Runs one pytest target only |

---

## Repo layout

```text
ai-dotfiles/
├─ agent/                   ← source of truth
│   ├─ mcp/
│   ├─ rules/
│   └─ skills/
├─ cli/                     ← sync-agents CLI (TypeScript) and its tests
├─ docs/                    ← architecture, conventions
├─ scripts/                 ← setup, lint, test
├─ tests/                   ← Python tests (empty)
├─ .agent-sync.json         ← what goes to each scope
├─ npx-skills.txt           ← marketplace skills for personal machines
├─ .claude/                 ← generated, do not edit
└─ .cursor/                 ← generated, do not edit
```

> **Coding agents:** read `AGENTS.md` instead of this file.
