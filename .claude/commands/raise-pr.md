<!-- AUTO-GENERATED — do not edit by hand.
     Source of truth: agent/ directory. Run `make sync-agents` to regenerate. -->

---
description: Generate and open a pull request based on the latest changes in the
  current branch
---

# Raise PR

## Overview
Generate and open a pull request based on the latest changes in the current branch.
If a PR already exists for the current branch, update its description instead of creating a new one.
If a standard pull request template file exists in the repository (e.g. `.github/PULL_REQUEST_TEMPLATE.md`), use that file to structure the description.
If no template is found, use the default version in this prompt.

The pull request should summarise all **committed** changes in the current branch (since it diverged from the base branch), include an actionable title, and request review from relevant collaborators.

## Important: Do NOT Commit or Push
**CRITICAL**: This command should NEVER commit, stage, or push changes unless the user EXPLICITLY asks.
- If changes are uncommitted, inform the user and provide the exact git commands they need to run manually.
- If changes are committed but not pushed, inform the user and provide the push command.
- Only proceed with creating the PR if the branch is already pushed to the remote.

## Technical Notes for AI Assistants

### Adapter note (Cursor only): Handling sandbox restrictions
When running in a sandboxed environment (like Cursor), GitHub CLI commands require special permissions to access the user's local authentication credentials.

**Critical (Cursor only):** ALL `gh` (GitHub CLI) commands MUST be executed with `required_permissions: ["all"]` to access the user's authenticated session stored in their keyring.

Example:
```python
run_terminal_cmd(
    command="gh auth status",
    required_permissions=["all"]  # Required to access user's gh auth keyring
)
```

Without this permission, you'll see authentication errors even if the user has properly authenticated GitHub CLI in their local terminal.

**Apply this to all `gh` commands (Cursor only):**
- `gh auth status`
- `gh pr create`
- `gh pr edit`
- `gh pr list`
- Any other GitHub CLI operations

**Non-Cursor environments:** run `gh` normally (no special `required_permissions` flag needed).

## Steps

1. **Check branch status**
   - Verify if changes are committed and pushed to the remote repository.
   - If there are **any staged or uncommitted changes**, **STOP** and inform the user with the exact commands to commit them (do NOT commit on their behalf).
   - If changes are committed but not pushed, **STOP** and provide the exact push command.

2. **Check GitHub CLI authentication**
   - Before proceeding, verify if the user has GitHub CLI (`gh`) installed and authenticated.
   - **Important (Cursor only):** Run `gh auth status` with `required_permissions: ["all"]`.
   - If `gh` is not authenticated, **STOP** and present two options:
     - **Option A**: Authenticate with GitHub CLI: `gh auth login`
     - **Option B**: Generate the PR title and description for the user to create manually on GitHub.

3. **Check for existing PR**
   - Look for an existing pull request from the current branch to `main` (or the default base branch).
   - If a PR already exists, proceed to update it (skip to step 6).

4. **Identify changes**
   - Collect all **committed** changes in the current branch since it diverged from `main`.
   - Summarise modifications by file or component (added, removed, or updated content).

5. **Generate PR content**
   - Create a concise, descriptive title following repository naming standards.
   - Write a clear description using `.github/PULL_REQUEST_TEMPLATE.md` if available, otherwise apply the default structure below.

6. **Create or update the PR**
   - **Before doing anything on GitHub**: print the proposed PR title and full description and ask the user to confirm.
   - **Option A (GitHub CLI)**: Use `gh pr create` or `gh pr edit`.
     - Use `required_permissions: ["all"]` for all `gh` commands (Cursor only).
     - After creation/update: output the PR URL as a **clickable Markdown link**, e.g. `[PR #23](https://github.com/org/repo/pull/23)` — never output a bare URL.
   - **Option B (Manual)**: Provide the formatted PR title, complete description, and a clickable link to GitHub's create PR page.

## Default PR template

**Title:** _Short, action-oriented summary of the change_

**Description:**
- What changed
- Why it changed
- Impact or dependencies
- Screenshots (if applicable)

**Checklist:**
- [ ] Code changes tested
- [ ] Documentation or metadata updated
