# README Template Guide

How to fill in each section of `README-TEMPLATE.md`.

## Version tag

`<!-- readme_version: 1.0.0 -->` — keep this at the top. Used by the readmify skill to determine update strategy.

## Project Name

Use the repo/project name. Should match the folder name or package name.

## One-line description

One sentence. What does it do? For whom? E.g. "Agent-agnostic starter workspace for building AI agent projects."

## Overview

2–4 sentences max. Answer: what does it do, why does it exist, who uses it. Do not repeat the one-liner.

## Getting Started / Prerequisites

List only the non-obvious prerequisites. Assume git and a terminal are available. Include:
- Runtime version (Python 3.12, Node 22, etc.)
- Package manager (pip, pnpm, uv, etc.)
- Required credentials or accounts (API keys, service access)
- Any required local services (Docker, database, etc.)

## Getting Started / Installation

Exact, runnable shell commands only. Copy-paste friendly. No explanations — the commands should be self-evident.

## Getting Started / Running

The command(s) to actually run the project locally. Include common variants (dev mode, specific features, etc.) if relevant.

## Commands

List the most useful commands. Every row should be something a developer or agent will actually run. Omit commands that are rarely used or only for CI.

## Architecture

1–3 sentences or a simple diagram. Point to `docs/architecture.md` for detail. Purpose: help a new contributor understand the big picture in 30 seconds.

## Tech Stack

6 technologies max. Include: runtime, main framework, LLM provider (if applicable), test framework, package manager. Use specific versions where known.

## Environments

Only include if there are deployed environments someone accessing this README needs to know about. Leave this section out for libraries and internal tools.

## Contributing

Point to conventions and workflow docs. Add any specific contribution rules here (e.g. "run `make test` before submitting PRs").

## Additional Information

Anything that doesn't fit the above. Links to Confluence, Miro, design docs, ADRs, etc.
