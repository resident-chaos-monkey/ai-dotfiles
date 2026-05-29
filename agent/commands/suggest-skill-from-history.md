---
title: Suggest Skill from Git History
name: suggest-skill-from-history
type: command
compatible_tools: [cursor, copilot, claude]
description: Analyze merged default-branch git history, detect recurring change patterns, and suggest formalising them as a skill or rule. Output is specific to the repo being analysed.
metadata:
  author: "@ltaranto"
  tags: [skills, git, meta, repeatability, history, authoring]
---

# Suggest Skill from Git History

Discover **repeatable work** your team has already done on the default branch, then suggest capturing it as a **skill** (multi-step procedure) or **rule** (ongoing convention). Works in any git repository — the suggestions produced will be specific to the repo being analysed.

**Example:** 15 merges mostly edit `config/recommenders/*.yaml` with messages like “add X recommender to config”. That is a chore people repeat without labeling it “a skill”. This command names the pattern with evidence and offers next steps (for example `/skill-creator`).

## What this is not

- Not a catalog of toolkit skills to install.
- Not auto-creating or committing skills — suggestions and opt-in only.
- Not reviewing unmerged local work unless the user asks to include the current branch.

## Safety (read-only)

**Allowed:** `git fetch <remote> --prune`, `git remote set-head <remote> -a`, `git log`, `git diff`, `git show`, `git shortlog`, `git rev-parse`, `git symbolic-ref`, `git remote`, `git status`; optional read-only `gh pr list`, `gh pr view`, `gh api` for merge metadata.

**Forbidden:** `git checkout`, `git switch`, `git pull`, `git merge`, `git rebase`, `git commit`, `git push`, or any edits to project files unless the user explicitly starts skill/rule authoring in a follow-up.

Stay on the current branch. Refresh remote refs only.

## Step 1 — Resolve remote and default branch

1. **Remote:** `upstream` if present, else `origin`. If neither exists, stop and ask.
2. **Fetch:** `git fetch <remote> --prune`
3. **Default branch** (do not assume `main` / `master`; do not trust stale local branches):
   - `git symbolic-ref refs/remotes/<remote>/HEAD --short` → strip `<remote>/` prefix.
   - If unset: `git remote set-head <remote> -a` once, then retry.
   - Verify: `git rev-parse --verify <remote>/<base>^{commit}`
4. Record **base ref** as `<remote>/<base>` for all history queries below.

Optional: if `gh` is available and authenticated, `gh repo view --json defaultBranchRef` can confirm the default branch name.

## Step 2 — Choose history window

Use defaults unless the user specifies otherwise:

| Parameter | Default |
|-----------|---------|
| Commits scanned | Last **150** commits on default branch, `--first-parent` (mainline merges) |
| Time window | If fewer than 30 commits exist, use all; else prefer commits from the last **3 months** (`--since=3.months.ago`) within that cap |
| Minimum evidence | **≥3** distinct commits (or merge PRs) in a cluster to report a pattern |

Commands (adjust `-n` / `--since` if the user asked):

```bash
git log <remote>/<base> --first-parent -n 150 --since=3.months.ago \
  --pretty=format:'%H%x09%an%x09%ad%x09%s' --date=short

git log <remote>/<base> --first-parent -n 150 --since=3.months.ago \
  --name-only --pretty=format:'COMMIT %H %s'
```

Optional enrichment with GitHub CLI:

```bash
gh pr list --state merged --base <base> --limit 100 --json number,title,mergedAt,files
```

Use PR titles and file lists only when they strengthen clustering; git log remains the source of truth.

## Step 3 — Detect repeatable patterns

Group activity into **clusters**. A cluster is a candidate for a skill or rule when it meets the minimum evidence threshold.

**Before any clustering begins, filter out bot-authored commits.** Drop any commit (or PR) where the author login ends in `[bot]` (e.g. `renovate[bot]`, `dependabot[bot]`, `github-actions[bot]`). These are high-volume and repetitive but represent no human work worth a skill. Apply this filter to all substeps below (3a–3c).

### 3a — Path clustering

- Normalize paths: collapse `a/../b`, take repo-relative paths from `git log --name-only`.
- Ignore noise paths unless they dominate: `package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, bulk formatting-only commits (single-file `*.md` with message “format” / “lint” only).
- Cluster by:
  - **Same directory prefix** (e.g. `config/recommenders/` in ≥3 commits)
  - **Same file** with repeated edits (e.g. `config/recommenders/registry.yaml`)
  - **Same extension + area** (e.g. `migrations/*.sql`, `**/*.test.ts` under one package)

### 3b — Commit subject similarity

- Normalize subjects: lowercase, strip PR numbers (`(#1234)`), conventional-commit prefixes (`feat:`, `chore:`).
- Flag template-like subjects:
  - Shared prefix/suffix: “add * recommender”, “bump * dependency”, “register * in catalog”
  - High token overlap across ≥3 subjects
- Note authors only if it helps the user recognize team ritual (optional table); do not expose emails unnecessarily.

### 3c — Diff shape (sample, don’t scan entire history)

For the **top 2–3** path clusters by commit count, sample at most **3** commits spread across time:

```bash
git show <hash> --stat
git show <hash> -- <representative-path>
```

Look for:

- Mostly **additive** hunks (new block, new row, new case copy-pasted from prior)
- Same **structural edit** (new stanza in YAML, new entry in array, new switch case, new test mirroring an existing file)
- Repeated **pairing** of files (config + test + doc updated together)

### 3d — Name the workflow (hypothesis)

For each cluster that passes thresholds, write a short **workflow name** in plain language (imperative, specific to this repo):

- Good: “Add a new recommender to the recommendations engine config”
- Bad: “YAML changes”

## Step 4 — Skill vs rule vs command

| Capture as | When |
|------------|------|
| **Skill** | Multi-step procedure, judgment calls, files to touch, ordering, pitfalls, examples — agent should follow a playbook |
| **Rule** | Repeatable **convention** in specific files (required fields, naming, tests always co-located) — enforce on matching paths |
| **Command** | User invokes rarely but wants a fixed checklist (could stay a one-off command in `.cursor/commands` or team toolkit) |
| **No action** | Pattern is bot-authored (author login ends in `[bot]`), only dependency bumps, version churn, or one logical change spread across <3 commits |

If both skill and rule fit, recommend **skill first** (procedure); mention a small rule only for hard constraints.

## Step 5 — Output format

Produce exactly these sections:

### 1) Scan summary

- Remote, default branch, commits analyzed (count + date range)
- Any limitations (shallow clone, new repo, sparse history)

### 2) Repeatable patterns (ranked)

For each cluster (max **5**, highest signal first):

1. **Workflow name** (hypothesis)
2. **Evidence** — commit count, example SHAs (short), example subjects, dominant paths
3. **What repeats** — 2–4 bullets describing the chore in repo terms
4. **Suggested capture** — Skill / Rule / Command
5. **Confidence** — High (≥5 similar commits + clear path/message alignment) / Medium (3–4) / Low (do not list Low in main list; mention in “weak signals” if present)

### 3) Weak signals (optional)

Patterns with only 2 commits or ambiguous diffs — one line each, no strong recommendation.

### 4) Recommended next steps (opt-in)

For each **High** or **Medium** pattern the user might act on:

- To author a skill: run **`/skill-creator`** (or `skill-creator` command) and use the workflow name + evidence as the concrete examples in Step 1 of that command.
- To author a rule: run **`/create-rule`** with `filePattern` matching the clustered paths (if installed); otherwise describe the rule and where it should live (`.cursor/rules/`, `.github/instructions/`, `CLAUDE.md`, etc.).
- To codify repo-wide agent instructions: run **`/generate-agents-md`** or **`/generate-rules`** when the pattern is a general convention, not a single procedure (if installed); otherwise summarize the convention for the user to add to the appropriate instructions file.

**Do not** create files or commits unless the user explicitly asks in a follow-up.

Close with one question:

> Which pattern should we turn into a skill or rule first?

## Step 6 — When history is insufficient

If fewer than **10** commits on the default branch, or no cluster meets the minimum evidence:

- Say so clearly.
- Offer to re-run with a longer window, include the current feature branch (`git log <remote>/<base>..HEAD`), or run again after more merges.
- Optionally note **live** repetition if the user’s current session/open files match a known chore (weak signal only).

## Quality bar

- Every listed pattern must cite **paths and commit subjects**, not generic advice.
- Prefer **fewer, higher-confidence** patterns over a long laundry list.
- Wording must work for **any** repo (recommendations engine, monorepo service, infra, docs-only) — infer names from paths and messages, not from a fixed tool map.
