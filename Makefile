.PHONY: help new setup hooks install uninstall lint test sync-agents list-agents validate-agents doctor install-skills update-skills

# The skills CLI version every machine runs. Pinned rather than @latest so a new
# npm release is never run unreviewed; bump it on purpose and commit.
SKILLS_CLI := skills@1.10.1

help:
	@echo "AI Agent Project Baseline commands:"
	@echo "  make new NAME=../my_new_agent_project  Create project from baseline"
	@echo "  make setup                             Create .venv, install dev deps, install CLI"
	@echo "  make hooks                             Install git hooks: betterleaks secret scan + block AI agent commits"
	@echo "  make install                           Build CLI and link as global 'sync-agents' command"
	@echo "  make uninstall                         Remove global 'sync-agents' command"
	@echo "  make lint                              Run ruff lint + format check"
	@echo "  make test [TEST=path]                  Run pytest + CLI tests (TEST runs only that pytest target)"
	@echo "  make sync-agents                       Distribute agent/ config to Grok Build and Claude Code (no prompts)"
	@echo "  make list-agents                       Show each agent/ item and which scopes it syncs to"
	@echo "  make validate-agents                   Dry-run sync: exit non-zero if files are out of sync"
	@echo "  make doctor                            Check .agent-sync.json, agent/ frontmatter and MCP files for mistakes"
	@echo "  make install-skills                    Install missing npx-skills.txt skills into ~/.agents/skills (personal profile only)"
	@echo "  make update-skills                     Update installed global skills to their latest versions (personal profile only)"

new:
	@if [ -z "$(NAME)" ]; then \
		echo "Usage: make new NAME=../my_new_agent_project"; \
		exit 1; \
	fi
	./scripts/create-project.sh "$(NAME)"

setup:
	./scripts/setup.sh
	cd cli && pnpm install --frozen-lockfile

hooks:
	@command -v betterleaks >/dev/null || { echo "betterleaks not found: brew install betterleaks"; exit 1; }
	@command -v pre-commit >/dev/null || { echo "pre-commit not found: brew install pre-commit"; exit 1; }
	pre-commit install

install:
	cd cli && pnpm install --frozen-lockfile && pnpm build && npm link

uninstall:
	npm unlink -g sync-agents

lint:
	./scripts/lint.sh

test:
	./scripts/test.sh $(TEST)
	@if [ -z "$(TEST)" ]; then cd cli && pnpm typecheck && pnpm test; fi

sync-agents:
	cd cli && pnpm tsx src/index.ts sync --workspace "$(CURDIR)"

list-agents:
	cd cli && pnpm tsx src/index.ts list

validate-agents:
	cd cli && pnpm tsx src/index.ts sync --check --workspace "$(CURDIR)"

doctor:
	cd cli && pnpm tsx src/index.ts doctor --workspace "$(CURDIR)"

# Ask the CLI for the profile so .env has one parser (cli/src/core/profile.ts).
# $(1) is the target name, used in the skip message.
define require_personal_profile
profile="$$(cd cli && pnpm -s tsx src/index.ts profile)" || exit 1; \
	if [ "$$profile" != "personal" ]; then \
		echo "⏭️  $(1): skipped (marketplace skills are personal-machine only; set DOTFILES_PROFILE=personal in .env)"; \
		exit 0; \
	fi
endef

# Installs only skills missing from ~/.agents/skills, so adding one skill does not
# also pull unreviewed upstream changes to the rest; `make update-skills` does that.
# One `skills add` per repo, with -s for each skill, so each repo is cloned once.
install-skills:
	@$(call require_personal_profile,install-skills); \
	groups="$$(grep -Ev '^\s*(#|$$)' npx-skills.txt | while read -r line; do \
			[ -f "$$HOME/.agents/skills/$${line#*@}/SKILL.md" ] || echo "$$line"; \
		done | awk -F@ ' \
		NF != 2 || $$2 == "" { print "❌ npx-skills.txt: expected owner/repo@skill, got: " $$0 > "/dev/stderr"; bad = 1; exit 1 } \
		!($$1 in args) { order[++n] = $$1 } \
		{ args[$$1] = args[$$1] " -s " $$2 } \
		END { if (bad) exit 1; for (i = 1; i <= n; i++) print order[i] args[order[i]] }')" || exit 1; \
	if [ -z "$$groups" ]; then echo "✅ install-skills: all skills in npx-skills.txt are installed"; exit 0; fi; \
	printf '%s\n' "$$groups" | while read -r repo args; do \
		npx -y $(SKILLS_CLI) add "$$repo" $$args -g -y </dev/null || exit 1; \
	done

update-skills:
	@$(call require_personal_profile,update-skills); \
	npx -y $(SKILLS_CLI) update -g </dev/null
