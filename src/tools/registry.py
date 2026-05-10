from __future__ import annotations

from collections.abc import Callable
from typing import Any

from src.tools import ask_advisor
from src.tools.context import ToolContext

ToolHandler = Callable[[ToolContext, dict[str, Any]], str]


class ToolRegistry:
    """Collects Anthropic-style tool definitions and dispatches by name."""

    def __init__(self) -> None:
        self._definitions: list[dict[str, Any]] = []
        self._handlers: dict[str, ToolHandler] = {}

    def register(self, definition: dict[str, Any], handler: ToolHandler) -> None:
        name = definition["name"]
        if name in self._handlers:
            raise ValueError(f"Duplicate tool registration: {name}")
        self._definitions.append(definition)
        self._handlers[name] = handler

    @property
    def definitions(self) -> list[dict[str, Any]]:
        return list(self._definitions)

    def dispatch(self, ctx: ToolContext, name: str, tool_input: dict[str, Any]) -> str:
        handler = self._handlers.get(name)
        if handler is None:
            return f"error: unknown tool {name!r}"
        return handler(ctx, tool_input)


def build_default_registry() -> ToolRegistry:
    reg = ToolRegistry()
    reg.register(ask_advisor.tool_definition(), ask_advisor.handle_ask_advisor)
    return reg
