from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

from anthropic import Anthropic

from src.core.config import load_config
from src.core.models import AgentConfig
from src.core.paths import find_repo_root
from src.tools.context import ToolContext
from src.tools.registry import build_default_registry


def _load_text(path: Path) -> str:
    if not path.is_file():
        raise FileNotFoundError(f"Required file missing: {path}")
    return path.read_text(encoding="utf-8")


def build_system_prompt(repo_root: Path) -> str:
    system = _load_text(repo_root / "agent" / "priming" / "system.md")
    escalation = _load_text(repo_root / "agent" / "rules" / "advisor-escalation.md")
    return (
        system + "\n\n---\n\nYou are running in **advisor mode**: you have an `ask_advisor` tool. "
        "Follow the escalation policy in the following document.\n\n" + escalation
    )


def _assistant_content_blocks(response: Any) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    for block in getattr(response, "content", []) or []:
        btype = getattr(block, "type", None)
        if btype == "text":
            blocks.append({"type": "text", "text": getattr(block, "text", "") or ""})
        elif btype == "tool_use":
            blocks.append(
                {
                    "type": "tool_use",
                    "id": getattr(block, "id", "") or "",
                    "name": getattr(block, "name", "") or "",
                    "input": getattr(block, "input", None) or {},
                }
            )
    return blocks


def _print_visible_text(response: Any) -> None:
    for block in getattr(response, "content", []) or []:
        if getattr(block, "type", None) == "text":
            text = getattr(block, "text", "") or ""
            if text.strip():
                print(text, end="" if text.endswith("\n") else "\n")


def run_executor_loop(
    *,
    client: Any,
    config: AgentConfig,
    repo_root: Path,
    user_task: str,
    max_turns: int | None = None,
) -> None:
    registry = build_default_registry()
    ctx = ToolContext(client=client, repo_root=repo_root, config=config)
    system = build_system_prompt(repo_root)
    tools = registry.definitions

    messages: list[dict[str, Any]] = [
        {
            "role": "user",
            "content": [{"type": "text", "text": user_task}],
        }
    ]

    turns = max_turns if max_turns is not None else config.max_executor_turns
    for _ in range(turns):
        response = client.messages.create(
            model=config.executor_model,
            max_tokens=int(getattr(config, "executor_max_tokens", 8192)),
            system=system,
            messages=messages,
            tools=tools,
        )
        _print_visible_text(response)
        assistant_blocks = _assistant_content_blocks(response)
        messages.append({"role": "assistant", "content": assistant_blocks})

        stop_reason = getattr(response, "stop_reason", None)
        if stop_reason != "tool_use":
            return

        tool_results: list[dict[str, Any]] = []
        for block in assistant_blocks:
            if block.get("type") != "tool_use":
                continue
            tool_name = str(block.get("name") or "")
            tool_id = str(block.get("id") or "")
            tool_input = block.get("input")
            if not isinstance(tool_input, dict):
                tool_input = {}
            try:
                payload = registry.dispatch(ctx, tool_name, tool_input)
            except Exception as exc:  # noqa: BLE001 — surface tool errors to the model
                payload = f"error: tool {tool_name!r} failed: {exc}"
            tool_results.append(
                {
                    "type": "tool_result",
                    "tool_use_id": tool_id,
                    "content": payload,
                }
            )
        if not tool_results:
            return
        messages.append({"role": "user", "content": tool_results})


def main(argv: list[str] | None = None) -> int:
    argv = argv if argv is not None else sys.argv[1:]
    repo_root = find_repo_root()
    task = " ".join(argv).strip()
    if not task:
        print(
            "Usage: PYTHONPATH=. python -m src.orchestration.executor '<task>'\n"
            "Example: PYTHONPATH=. python -m src.orchestration.executor 'Summarize AGENTS.md.'",
            file=sys.stderr,
        )
        return 2

    config = load_config()
    client = Anthropic(api_key=config.api_key)
    run_executor_loop(client=client, config=config, repo_root=repo_root, user_task=task)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
