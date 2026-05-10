.PHONY: help new install setup lint test run run-advisor sync-context validate-context

help:
	@echo "AI Agent Project Baseline commands:"
	@echo "  make new NAME=../my_new_agent_project  Create project from baseline"
	@echo "  make install                           Alias for make setup"
	@echo "  make setup                             Create .venv and install dev dependencies"
	@echo "  make lint                              Run lint script"
	@echo "  make test                              Run test script"
	@echo "  make run                               Run agent script"
	@echo "  make run-advisor                       Run executor loop with ask_advisor tool"
	@echo "  make sync-context                      Build output/context/agent-context.md"
	@echo "  make validate-context                  Check required context files exist"

install: setup

new:
	@if [ -z "$(NAME)" ]; then \
		echo "Usage: make new NAME=../my_new_agent_project"; \
		exit 1; \
	fi
	./scripts/create-project.sh "$(NAME)"

setup:
	./scripts/setup.sh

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

