.PHONY: help new setup lint test sync-agents validate-agents

help:
	@echo "AI Agent Project Baseline commands:"
	@echo "  make new NAME=../my_new_agent_project  Create project from baseline"
	@echo "  make setup                             Create .venv, install dev deps, install CLI"
	@echo "  make lint                              Run ruff lint + format check"
	@echo "  make test [TEST=path]                  Run pytest (TEST is optional)"
	@echo "  make sync-agents                       Distribute agent/ config to .cursor/ and .claude/"
	@echo "  make validate-agents                   Dry-run sync: exit non-zero if files are out of sync"

new:
	@if [ -z "$(NAME)" ]; then \
		echo "Usage: make new NAME=../my_new_agent_project"; \
		exit 1; \
	fi
	./scripts/create-project.sh "$(NAME)"

setup:
	./scripts/setup.sh
	cd cli && pnpm install --frozen-lockfile

lint:
	./scripts/lint.sh

test:
	./scripts/test.sh $(TEST)

sync-agents:
	cd cli && pnpm tsx src/index.ts

validate-agents:
	cd cli && pnpm tsx src/index.ts sync --check
