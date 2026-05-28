---
title: Code review checklist
name: code-review
type: command
description: Local code reviewer that focuses on changes introduced in the current branch against the base branch.
compatible_tools: [cursor, copilot, claude]
metadata:
  tags: [code-review, git, quality]
---

# Code review checklist

## Overview
A local code reviewer that focuses **only on the changes introduced in this branch**.

## Instructions
1. **Determine the base branch**: Prefer `main`. If `main` does not exist, use `master`. If neither exists, ask the user which base branch to use.
2. **Check if your local base branch is up to date with the remote**:
   - Pick the remote: run `git remote -v` and use `upstream` if it exists; otherwise use `origin`.
   - If there is no suitable remote, ask the user what they want to do next, then stop and wait.
   - Fetch updates (safe; does not change local files): `git fetch <remote> --prune`
   - Check if local base is behind: `git log --oneline <base>..<remote>/<base>`
   - If that command prints any commits, your local `<base>` is **not up to date**.
3. **If not up to date, ask for confirmation before pulling**:
   - Ask: "Local `<base>` is behind `<remote>/<base>`. Do you want me to run `git pull <remote> <base>` to update it?"
   - If the user does not explicitly confirm, stop and wait.
   - If they confirm, ensure the working tree is clean (`git status --porcelain`). If not currently on `<base>`, temporarily switch to `<base>` to pull, then switch back.
4. **Proceed with the code review**:
   - Get the diff: `git diff <base>...HEAD`
   - Review only the changed lines and provide targeted feedback.

**Safety**: Do not edit project files or generate patches. Provide review feedback only; describe suggestions as recommendations referencing the diff. Only run `git pull` after explicit user confirmation.

If the repository includes a standard code review guide (e.g. `CODE_REVIEW.md` or `.cursor/rules/code-review.md`), refer to that first for project-specific requirements.

## Review categories (for changed code only)

### Functionality
- [ ] Changed code behaves as intended
- [ ] Edge cases in modified logic are handled correctly
- [ ] Error handling is appropriate for new/modified code
- [ ] No obvious bugs or logic errors in the changes

### Code quality
- [ ] Changes are readable and well-structured
- [ ] New/modified functions are small and focused
- [ ] New variable and function names are descriptive
- [ ] No unnecessary duplication introduced
- [ ] Changes adhere to project or team conventions

### Security
- [ ] No security vulnerabilities introduced in the changes
- [ ] New input validation and sanitisation where needed
- [ ] Sensitive data handling is proper in modified code
- [ ] No hardcoded credentials, secrets, or tokens added

### Maintainability
- [ ] Changes are modular and easy to update
- [ ] New/modified code has clear comments if needed
- [ ] Tests are present for new functionality
- [ ] Changes align with system architecture and style guides

## Output format
Provide a concise summary:
- **Files reviewed**: list files with changes
- **Issues found**: list issues with severity (blocker/major/minor/nit) and cite evidence by file and changed lines
- **Suggestions**: offer improvements tied to specific diff locations
- **Approval status**: recommend approve, request changes, or needs discussion

If you cannot access the diff or the base branch is unclear, ask only for what's missing and wait.
