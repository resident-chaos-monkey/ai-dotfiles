---
name: make-public-showcase
description: Make a public showcase repo from a private repo, as a curated one-way snapshot with a fresh history. Use when the user wants to publish, open-source or show a portfolio version of private work, or when a repo's AGENTS.md says public copies are made with this skill.
compatible_tools: [grok, claude]
---

# Make a public showcase

A **showcase** is a small public repo that shows how a problem was solved, in a form that a reader can follow in one sitting. It leaves out confidential material and the internal tooling of the full project. The private repo is the **core**. The showcase is a one-way snapshot of it: it never syncs back, and it is updated only by repeating this skill.

Work in a new folder beside the core. Change nothing in the core repo.

## 1. Agree the story

Ask the user what the showcase should prove, in one sentence (for example: "incremental CDF processing on open-source Delta, end to end"). Then propose the smallest set of core files that proves it, plus what the showcase needs that the core lacks: public or synthetic sample data, and a five-minute quick start.

Done when the user has confirmed the one-sentence story and an **include list**: explicit file paths and folders, each with the reason it is in.

## 2. Sort every candidate file

For each file on the include list, decide whether it shows a **pattern** or is **internal**:

| Public (pattern) | Private (internal) |
|---|---|
| One runnable end-to-end example | Generators, scaffolding and set-up automation |
| Architecture decisions, rewritten for a public reader | Tuned parameters, heuristics, prompts, evaluation sets |
| Tests and CI configuration | Names, data, schemas, URLs and contracts that belong to someone else |
| A README with a diagram and the trade-offs | Business documents and internal playbooks |

The test for a borderline file: does a reader need it to understand the pattern, or is it a finished tool that took weeks to refine? If it is a finished tool, leave it out, or replace it with a simplified version written for the showcase.

Done when every include-list entry is marked public, or replaced by a named simplified file. Show the user the final list before copying.

## 3. Copy into a fresh repo

1. Create a new empty folder and `git init` it. Use a new repo, never a fork or a visibility change on the core: a fork of a private repo cannot be made public, and a visibility change exposes the core's full history.
2. Copy only the paths on the include list. Rename private module and package names that reveal the core's internal structure.
3. Replace client-specific values with neutral sample values.

Done when the new folder contains only include-list paths and the files written for the showcase.

## 4. Scrub

Search the new folder for each of these, and fix every hit:

- secrets and tokens: run the secret scanner the user's git hooks use (such as betterleaks or gitleaks) over the folder, and also search for key, token, password and connection-string patterns
- client and employer names, internal hostnames, email addresses and absolute paths from the user's machine (`/Users/...`, `/home/...`)
- the core repo's name, its private dependencies and links to private repos
- TODOs and comments that describe private work

Done when every search returns nothing, and the user has read the full diff of the new folder.

## 5. Make it stand alone

- README: what it shows, a diagram, the trade-offs, and a quick start that works from a clean clone.
- Near the top of the README, one sentence that says this is a simplified version of a larger private project. Don't name the private repo or list what was left out.
- Licence, chosen by the user: MIT or Apache-2.0 if others may reuse the code, or no licence if it is read-only (all rights reserved).
- Run the showcase's own lint, tests and quick start from a clean clone.

Done when the quick start and tests pass from a clean clone.

## 6. Hand over

Make one initial commit, but only when the user asks you to. Leave creating the remote repo and pushing to the user, because publishing is irreversible. Report:

- the story, the include list and what was simplified or left out
- the scrub searches that ran and their results
- the command to publish, for the user to run, for example `gh repo create <name> --public --source . --push`
