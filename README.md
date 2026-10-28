# ai-dotfiles

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Cursor](https://img.shields.io/badge/Cursor-000000?style=flat&logo=cursor&logoColor=white)
![Claude Code](https://img.shields.io/badge/Claude_Code-D97757?style=flat&logo=anthropic&logoColor=white)

> Rules, skills, slash commands, and MCP config for Cursor and Claude Code — maintained in one place, synced anywhere.

One repo to hold all your AI coding-tool config. Push it to a specific project or install it globally across every repo on your machine.

---

## How it works

```
agent/          ← edit config here
    rules/
    skills/
    mcp/
        │
        └── sync-agents ──► .cursor/   (project rules, commands, skills)
                        ──► ~/.cursor/plugins/local/sync-agents/   (user rules, every repo)
                        ──► .claude/   (project or ~/.claude/)

npx-skills.txt  ← marketplace skills, personal machines only
        │
        └── make install-skills ──► ~/.agents/skills/
        └── sync-agents (personal) ──► ~/.cursor/skills/   (symlink for each listed skill)
```

`agent/` is the source of truth. `.cursor/` and `.claude/` are generated — never hand-edit them.

---

## Getting started

**1. Clone and install**

```bash
git clone https://github.com/resident-chaos-monkey/ai-dotfiles.git
cd ai-dotfiles
make setup    # Python venv + CLI deps
make hooks    # betterleaks secret scan + block AI agent commits (needs betterleaks + pre-commit)
make install  # links sync-agents as a global command
```

On a personal machine, export `DOTFILES_PROFILE=personal` before you sync or install skills (see [Machine profiles](#machine-profiles)). Leave it unset on a work laptop.

**2. Sync from any project**

```bash
cd ~/Code/some-project
sync-agents sync
```

`.agent-sync.json` chooses what to install and where. Edit it by hand, then run `sync-agents sync`. `sync-agents list` shows every item and the scopes it syncs to. `sync-agents doctor` checks the file for mistakes.

| Scope (`.agent-sync.json` key) | Target |
|--------|--------|
| `cursor` | `.cursor/` in the current project |
| `cursor-user` | Every repo on this machine. Rules go to `~/.cursor/plugins/local/sync-agents/`. Commands and skills stay in `~/.cursor/`. |
| `claude` | `.claude/` in the current project |
| `claude-user` | `~/.claude/` — global, every project. Rules go to `~/.claude/rules/*.md`, which Claude Code loads by itself. A rule with `globs` gets `paths:` frontmatter, so it loads only for matching files. `~/.claude/CLAUDE.md` is not touched. |

**3. Add your own config**

| What | Where |
|------|-------|
| Behaviour rules | `agent/rules/<name>.md` |
| Slash commands | `agent/commands/<name>.md` (create the folder; none ship yet) |
| Skills | `agent/skills/<name>/SKILL.md` |
| MCP servers | `agent/mcp/mcp.dev.json` |

Then update `.agent-sync.json` to include the new item  and run `make sync-agents`. Run `make doctor` to check for typos in `.agent-sync.json` and bad rule frontmatter.

### Machine profiles

`.agent-sync.json` can hold a `profiles` block. When `DOTFILES_PROFILE` matches a profile name, `sync-agents` adds that profile's items to the base selection. Items outside `profiles` sync on every machine.

```json
"profiles": {
  "personal": { "claude-user": { "rules": ["agent-behavior", "code-conventions", "testing"] } }
}
```

Claude Code is only used on the personal laptop, so its user-level rules live under `profiles.personal`. `make list-agents` marks profile-only items with `P`.

---

## Third-party skills

`npx-skills.txt` lists global skills installed with `npx skills add`, one `owner/repo@skill` per line. `make install-skills` installs them for every agent `npx skills` detects on the machine.

These are marketplace skills, so they are for personal machines only. The list holds the skills used on the personal laptop: `mattpocock/skills`, `find-skills` and `simple-english`. They install to `~/.agents/skills/`. `npx skills` links Claude Code and the other agents that keep their own skills folder. It does not fill `~/.cursor/skills/`, which is the folder Cursor reads. On a personal machine, `sync-agents` and `make install-skills` symlink each listed skill from `~/.agents/skills/` into `~/.cursor/skills/`. Both skip unless `DOTFILES_PROFILE=personal` is exported; the dotfiles repo sets that in its gitignored `zsh/local.zsh`. Leave it unset on a work laptop.

To remove a skill, run `npx skills remove -g <skill>` and delete its line from `npx-skills.txt`. The next personal sync removes the `~/.cursor/skills` symlink. Otherwise the next `make install-skills` puts the skill back. Add `-a <agent>` (for example `-a claude-code`) to remove it from one agent only.

Not everything in `npx skills ls -g` belongs in that list. Entries marked `Source: local` were copied in by something else: `sync-agents`, an employer tool, or an installer such as `deja install` (deja-vu itself is a Homebrew formula).

---

## Commands

| Command | Description |
|---------|-------------|
| `make setup` | Create `.venv`, install Python dev deps, install CLI deps |
| `make new NAME=../path` | Copy this repo as the starting point for a new project |
| `make hooks` | Install git hooks: betterleaks secret scan, and a `commit-msg` check that rejects commits co-authored by an AI coding agent (Cursor, Claude, Copilot, Codex, Aider, Devin, Jules, Gemini, Windsurf) |
| `make install` | Build CLI and link `sync-agents` as a global command |
| `make uninstall` | Remove global `sync-agents` command |
| `make sync-agents` | Sync from `.agent-sync.json` without prompts (workspace = this repo) |
| `make list-agents` | Show each `agent/` item and which scopes it syncs to (profile applied) |
| `make validate-agents` | Dry-run sync — exits non-zero if files are out of date |
| `make doctor` | Read-only check of `.agent-sync.json`, `agent/` frontmatter and MCP target files |
| `make install-skills` | Install `npx-skills.txt` and symlink those skills into `~/.cursor/skills` (only when `DOTFILES_PROFILE=personal`) |
| `make lint` | Run ruff on `tests/` |
| `make test` | Run pytest on `tests/` (empty for now), then the `sync-agents` CLI tests (vitest) |
| `make test TEST=tests/path::node` | Run one pytest target only |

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
├─ .agent-sync.json         ← install manifest (what goes where)
├─ npx-skills.txt           ← global skills to install with npx skills
├─ .claude/                 ← generated — do not edit
└─ .cursor/                 ← generated — do not edit
```

> **Coding agents:** read `AGENTS.md` instead of this file.
