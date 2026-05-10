.PHONY: help new install setup lint test run run-advisor sync-context validate-context sync-agents validate-agents

help:
	@echo "AI Agent Project Baseline commands:"
	@echo "  make new NAME=../my_new_agent_project  Create project from baseline"
	@echo "  make install                           Alias for make setup"
	@echo "  make setup                             Create .venv, install dev deps, install CLI"
	@echo "  make lint                              Run lint script"
	@echo "  make test                              Run test script"
	@echo "  make run                               Run agent script"
	@echo "  make run-advisor                       Run executor loop with ask_advisor tool"
	@echo "  make sync-context                      Build output/context/agent-context.md"
	@echo "  make validate-context                  Check required context files exist"
	@echo "  make sync-agents                       Distribute agent/ config to .cursor/ and .claude/"
	@echo "  make validate-agents                   Dry-run sync: exit non-zero if files are out of sync"

install: setup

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
	./scripts/test.sh

run:
	./scripts/run-agent.sh

run-advisor:
	./scripts/run-advisor.sh

sync-context:
	./scripts/sync-context.sh

validate-context:
	./scripts/validate-context.sh

sync-agents:
	cd cli && pnpm tsx src/index.ts sync

validate-agents:
	cd cli && pnpm tsx src/index.ts sync --check

