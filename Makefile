.PHONY: help setup hooks install uninstall lint test sync-agents list-agents validate-agents doctor install-skills audit-skills update-skills

# The skills CLI version every machine runs. Pinned rather than @latest so a new
# npm release is never run unreviewed; bump it on purpose and commit.
SKILLS_CLI := skills@1.10.1

# Cisco's scanner for new skill versions, run with uvx. The date also fixes its
# dependencies: packages published later are ignored. Bump both on purpose.
SKILL_SCANNER := cisco-ai-skill-scanner==2.3.4
SKILL_SCANNER_PACKAGES_BEFORE := 2026-12-28
SCANNER_ARGS = --scanner $(SKILL_SCANNER) --scanner-packages-before $(SKILL_SCANNER_PACKAGES_BEFORE)

help:
	@echo "ai-dotfiles commands:"
	@echo "  make setup                             Install the CLI's dependencies"
	@echo "  make hooks                             Install git hooks: betterleaks secret scan + block AI agent commits"
	@echo "  make install                           Build CLI and link as global 'sync-agents' command"
	@echo "  make uninstall                         Remove global 'sync-agents' command"
	@echo "  make lint                              Type-check the CLI"
	@echo "  make test [TEST=path]                  Run the CLI tests (TEST is a path in cli/)"
	@echo "  make sync-agents                       Distribute agent/ config to Grok Build and Claude Code (no prompts)"
	@echo "  make list-agents                       Show each agent/ item and which scopes it syncs to"
	@echo "  make validate-agents                   Dry-run sync: exit non-zero if files are out of sync"
	@echo "  make doctor                            Check .agent-sync.json, agent/ frontmatter and MCP files for mistakes"
	@echo "  make install-skills                    Install npx-skills.txt skills at their approved commits (personal profile only)"
	@echo "  make audit-skills [SKILL=name]         Report new skill versions and what to check in them; SKILL adds the AI checks and the full diff"
	@echo "  make update-skills                     Audit new skill versions, then ask before installing each (personal profile only)"

setup:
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
	cd cli && pnpm typecheck

test:
	cd cli && pnpm test $(TEST)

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

# Every skill is pinned to an approved commit in npx-skills.txt. Installs use only
# that commit; `make update-skills` is the one place a new commit gets approved.
install-skills:
	@$(call require_personal_profile,install-skills); \
	cd cli && pnpm -s tsx src/index.ts skills install --skills-cli $(SKILLS_CLI)

audit-skills:
	@$(call require_personal_profile,audit-skills); \
	cd cli && pnpm -s tsx src/index.ts skills audit $(SCANNER_ARGS) $(if $(SKILL),--skill $(SKILL))

update-skills:
	@$(call require_personal_profile,update-skills); \
	cd cli && pnpm -s tsx src/index.ts skills update --skills-cli $(SKILLS_CLI) $(SCANNER_ARGS)
