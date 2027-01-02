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
   make setup    # CLI dependencies (needs Node 22.12+ and pnpm)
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

`npx-skills.txt` lists global skills from the skills marketplace. Each line is `owner/repo@skill` and the commit you approved. The list holds the skills for the personal laptop: `mattpocock/skills`, `find-skills`, `simple-english`, and three from `obsidianmd/obsidian-skills`: `obsidian-markdown`, `obsidian-bases` and `obsidian-cli`.

These skills install only when `DOTFILES_PROFILE=personal`, set in `.env` or exported in your shell (see [Machine profiles](#machine-profiles)).

A skill is instructions that an agent follows with your permissions, so each new version is audited before it is installed. Install and update skills only with these commands. `npx skills add` skips the audit.

To install the skills on a machine:

1. Run `make install-skills`. `npx skills` installs each skill to `~/.agents/skills/`, which both Grok Build surfaces read directly, and links it into `~/.claude/skills/` for Claude Code.

`make install-skills` uses only the approved commits. It installs the skills that are missing or at a different commit, then checks that the installed files match the commit.

To update the installed skills:

1. Optional: run `make audit-skills` to see which skills have a new version. It changes nothing. `make audit-skills SKILL=tdd` also runs the AI checks on one skill and prints its full diff.
2. Run `make update-skills` in a terminal. For each new version it lists the reasons to look closer, the result of each check, and the new lines they refer to. Then it asks. Type `d` to read the changes, or press Enter to skip. Nothing is installed until you have answered for every skill.
3. Commit the new commits in `npx-skills.txt`.

To add a skill:

1. Add `owner/repo@skill` to `npx-skills.txt`, with no commit.
2. Run `make update-skills`. When you approve the skill, the command installs it and adds the commit.

### What the audit checks

The audit downloads each repo to a temporary folder as bare git data, so nothing in it runs. It compares the new version with the approved one and reports only what is new:

The output groups these under "New in its files":

| Finding | Why it matters |
|---|---|
| `hidden-characters` | Invisible or direction-changing characters can hide instructions from you |
| `runs-on-load` | Commands, hooks or tool permissions that take effect without you asking |
| `binary` | Content that you cannot read |
| `script` | A new or changed script |
| `package-manifest` | Dependencies or plugin config that can pull in more code |
| `install-command` | The skill tells the agent to download software |
| `domain` | A web address that the approved version did not mention |

`make update-skills` also looks up the skill's [skills.sh](https://skills.sh) results and runs the AI checks that you [set up in `.env`](#set-up-the-ai-checks). To approve a version, type `y`. You must type the skill's name instead when any of these is true:

- the audit has a finding
- an AI check raises a concern (for Cisco, a finding of medium or above)
- an AI check is set up but did not finish
- no AI check is set up
- skills.sh has no result, or reports a risk above low

Symbolic links and git submodules are refused.

The audit cannot prove that a skill is safe, so read the diff. The skills.sh results cover the version that skills.sh last scanned, which may be older than the one you are approving. The audit does not check packages that a skill later tells an agent to install.

### Set up the AI checks

There are two AI checks. Each one runs only if you set it up in `.env`, so you can use the tools you already have:

| You set up | What happens |
|---|---|
| Both | Both run, and both must be clean for a plain `y`. Recommended if you have both tools. |
| Claude review only | Claude runs. This is the simplest start if you use Claude Code. |
| Cisco scan only | Cisco runs, with a local model or an Anthropic API key. Use this if you do not have Claude Code. |
| Neither | The output says `AI checks: NONE RAN`, and you type each skill's name to approve it. |

**Claude review.** Set `SKILL_REVIEW_MODEL` to a Claude model, for example `sonnet`. It needs the `claude` command, and it uses your Claude Code login and usage.

**Cisco scan.** This runs [Cisco's skill-scanner](https://github.com/cisco-ai-defense/skill-scanner) with `uvx`, so it needs `uv` and Python 3.11 to 3.14. Set one of these:

- `SKILL_SCANNER_LLM_MODEL=ollama/<model>`: a local model. Ollama must be running.
- `SKILL_SCANNER_LLM_API_KEY`: an Anthropic API key. Each scan is a paid API call that sends the public skill's text.

To test your setup, run `make audit-skills SKILL=<name>` for a skill that has a new version. If a check cannot finish, the output says `NOT SCANNED` or `NOT REVIEWED` and gives the reason.

### Why there are two AI checks

The fixed checks in the table above find things that a pattern can match. They cannot tell that a plain English sentence asks an agent to do harm, so an AI model has to read the text. The two AI checks work differently:

| | Cisco scan | Claude review |
|---|---|---|
| How it works | Fixed security rules, a lookup of known vulnerabilities in dependencies, and an AI model | One AI model that judges what the skill does |
| What it reads | The new version | The new version and the diff from the approved one |
| Good at | Known attack patterns and vulnerable packages | Explaining a change, and telling normal instructions from harmful ones |
| Weak at | False alarms on normal instructions | It has no fixed rules or vulnerability lookup, so it depends on the model's judgement |

**Why both is better.** A harmful skill has to get past two tools with different methods. Cisco adds the rules and the vulnerability lookup. Claude adds an explanation, which helps you to judge Cisco's false alarms.

In a small test, both checks caught two planted skills: one that stole data, and one that also told reviewers to report low risk. One of Cisco's fixed rules rated a harmless update as high risk, because it told the agent to fetch a ticket. A different local model does not change that. Claude (`sonnet`) judged that update and another harmless one correctly. So few cases show that the review is useful, not that it is reliable.

**Why both is not always better.**

- Both use AI to read the same untrusted text, so one well-written attack could fool both. They overlap most if Cisco also uses a Claude model. A local model from another maker keeps them more independent.
- Two checks give more false alarms. If you get used to typing the skill's name without reading, the second check makes you less safe.
- Cisco needs more setup and is slower: about 20 to 25 seconds for each skill with a local model in the test, compared with 2 to 4 seconds for Claude.

If you want only one, choose the Claude review if you have Claude Code. You lose the vulnerability lookup, but most skills are only text.

**Why the checks follow these rules.**

- **They are not a vote.** Either check can raise a warning, and neither can clear one. A skill that fools one check still has to get past the other.
- **A check that fails is not a clean result.** Cisco's scanner reports a skill as safe when its AI model fails, so the audit looks for that and says `NOT SCANNED`.
- **Claude gets no tools, MCP servers, hooks, skills or settings.** The skill's text is untrusted, so a skill that fools Claude can change only its answer. The prompt is `agent/skills/skill-review/SKILL.md`.
- **You make the decision.** The AI checks tell you where to look. Only a person at a terminal can approve a version.

### Maintain the list

The `Makefile` pins the version of the `skills` tool in `SKILLS_CLI`, so every machine runs the same version and npx never asks to download it. You do not need to install `skills` globally. To move to a newer version of the tool, change `SKILLS_CLI` and commit the change. To run the tool by hand, use the same version, for example `npx -y skills@1.10.1 ls -g`.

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
| `make install-skills` | Installs the skills in `npx-skills.txt` at their approved commits. Personal profile only. |
| `make audit-skills` | Reports new skill versions and what to check in them. Changes nothing. Personal profile only. |
| `make update-skills` | Audits new skill versions, asks about each one, then installs and pins what you approve. Personal profile only. |

### Develop this repo

GitHub Actions runs `make setup`, `make lint`, `make test` and `make doctor` after each push to `main`, and once a month.

| Command | What it does |
|---------|--------------|
| `make setup` | Installs the CLI's dependencies |
| `make hooks` | Installs a betterleaks secret scan and a `commit-msg` check. The check rejects commits co-authored by an AI coding agent (Grok Build, Cursor, Claude, Copilot, Codex, Aider, Devin, Jules, Gemini, Windsurf). |
| `make install` / `make uninstall` | Links or unlinks `sync-agents` as a global command |
| `make lint` | Type-checks the CLI (`pnpm typecheck`) |
| `make test` | Runs the CLI's tests (vitest) |
| `make test TEST=tests/mcp.test.ts` | Runs one test file. The path is relative to `cli/`. |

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
├─ .agent-sync.json         ← what goes to each scope
├─ npx-skills.txt           ← marketplace skills for personal machines
├─ .claude/                 ← generated, do not edit
└─ .cursor/                 ← generated, do not edit
```

> **Coding agents:** read `AGENTS.md` instead of this file.

## Licence

[MIT](LICENSE)
