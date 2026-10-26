.PHONY: help new setup install uninstall lint test sync-agents validate-agents install-skills

help:
	@echo "AI Agent Project Baseline commands:"
	@echo "  make new NAME=../my_new_agent_project  Create project from baseline"
	@echo "  make setup                             Create .venv, install dev deps, install CLI"
	@echo "  make install                           Build CLI and link as global 'sync-agents' command"
	@echo "  make uninstall                         Remove global 'sync-agents' command"
	@echo "  make lint                              Run ruff lint + format check"
	@echo "  make test [TEST=path]                  Run pytest (TEST is optional)"
	@echo "  make sync-agents                       Distribute agent/ config to .cursor/ and .claude/"
	@echo "  make validate-agents                   Dry-run sync: exit non-zero if files are out of sync"
	@echo "  make install-skills                    Install global skills listed in npx-skills.txt"

new:
	@if [ -z "$(NAME)" ]; then \
		echo "Usage: make new NAME=../my_new_agent_project"; \
		exit 1; \
	fi
	./scripts/create-project.sh "$(NAME)"

setup:
	./scripts/setup.sh
	cd cli && pnpm install --frozen-lockfile

install:
	cd cli && pnpm install --frozen-lockfile && pnpm build && npm link

uninstall:
	npm unlink -g sync-agents

lint:
	./scripts/lint.sh

test:
	./scripts/test.sh $(TEST)

sync-agents:
	cd cli && pnpm tsx src/index.ts

validate-agents:
	cd cli && pnpm tsx src/index.ts sync --check

install-skills:
	@grep -Ev '^\s*(#|$$)' npx-skills.txt | while read -r pkg; do \
		npx skills add "$$pkg" -g -y || exit 1; \
	done
