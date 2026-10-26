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
    commands/
    skills/
    mcp/
        │
        └── sync-agents ──► .cursor/   (project rules, commands, skills)
                        ──► ~/.cursor/plugins/local/sync-agents/   (user rules, every repo)
                        ──► .claude/   (project or ~/.claude/)
```

`agent/` is the source of truth. `.cursor/` and `.claude/` are generated — never hand-edit them.

---

## Getting started

**1. Clone and install**

```bash
git clone https://github.com/resident-chaos-monkey/ai-dotfiles.git
cd ai-dotfiles
make setup    # Python venv + CLI deps
make hooks    # betterleaks secret scan + block Cursor agent commits (needs betterleaks + pre-commit)
make install  # links sync-agents as a global command
```

**2. Sync from any project**

```bash
cd ~/Code/some-project
sync-agents
```

The interactive TUI lets you choose what to install and where:

| Column | Target |
|--------|--------|
| `Csr-W` | `.cursor/` in the current project |
| `Csr-U` | Every repo on this machine. Rules go to `~/.cursor/plugins/local/sync-agents/`. Commands and skills stay in `~/.cursor/`. |
| `Cld-W` | `.claude/` in the current project |
| `Cld-U` | `~/.claude/` — global, every project |

**3. Add your own config**

| What | Where |
|------|-------|
| Behaviour rules | `agent/rules/<name>.md` |
| Slash commands | `agent/commands/<name>.md` |
| Skills | `agent/skills/<name>/SKILL.md` |
| MCP servers | `agent/mcp/mcp.dev.json` |

Then update `.agent-sync.json` to include the new item and re-run `sync-agents`.

### Machine profiles

`.agent-sync.json` can hold a `profiles` block. When `DOTFILES_PROFILE` matches a profile name, `sync-agents` adds that profile's items to the base selection. Items outside `profiles` sync on every machine.

```json
"profiles": {
  "personal": { "claude-user": { "rules": ["agent-behavior", "code-conventions", "testing"] } }
}
```

Claude Code is only used on the personal laptop, so its user-level rules live under `profiles.personal`. The TUI edits the base selection only. Edit `profiles` by hand.

---

## Third-party skills

`npx-skills.txt` lists global skills installed with `npx skills add`, one `owner/repo@skill` per line. `make install-skills` installs them for every agent `npx skills` detects on the machine.

These are marketplace skills, so they are for personal machines only. The `mattpocock/skills` and `find-skills` entries are the Cursor skills used on the personal laptop. `make install-skills` skips unless `DOTFILES_PROFILE=personal` is exported; the dotfiles repo sets that in its gitignored `zsh/local.zsh`. Leave it unset on a work laptop.

Not everything in `npx skills ls -g` belongs in that list. Entries marked `Source: local` were copied in by something else: `sync-agents`, an employer tool, or an installer such as `deja install` (deja-vu itself is a Homebrew formula).

---

## Commands

| Command | Description |
|---------|-------------|
| `make setup` | Create `.venv`, install Python dev deps, install CLI deps |
| `make hooks` | Install git hooks: betterleaks secret scan, and a `commit-msg` check that rejects commits co-authored by the Cursor agent |
| `make install` | Build CLI and link `sync-agents` as a global command |
| `make uninstall` | Remove global `sync-agents` command |
| `make sync-agents` | Run interactive TUI (workspace = this repo) |
| `make validate-agents` | Dry-run sync — exits non-zero if files are out of date |
| `make install-skills` | Install global skills listed in `npx-skills.txt` (only when `DOTFILES_PROFILE=personal`) |
| `make lint` | Run linter |
| `make test` | Run tests |

---

## Repo layout

```text
ai-dotfiles/
├─ agent/                   ← source of truth
│   ├─ commands/
│   ├─ mcp/
│   ├─ rules/
│   └─ skills/
├─ cli/                     ← sync-agents CLI (TypeScript/Ink)
├─ docs/                    ← architecture, conventions, priming
├─ .agent-sync.json         ← install manifest (what goes where)
├─ npx-skills.txt           ← global skills to install with npx skills
├─ .claude/                 ← generated — do not edit
└─ .cursor/                 ← generated — do not edit
```

> **Coding agents:** read `AGENTS.md` instead of this file.
