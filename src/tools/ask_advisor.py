from __future__ import annotations

from typing import Any

from src.core.models import AdvisorRequest
from src.orchestration import advisor
from src.tools.context import ToolContext

ASK_ADVISOR_NAME = "ask_advisor"

ASK_ADVISOR_DESCRIPTION = (
    "Escalate a hard decision to the advisor model. Use ONLY when you have hit an architectural, "
    "security, or ambiguous multi-file decision that you cannot resolve confidently. "
    "Do NOT use for routine tasks."
)

ASK_ADVISOR_INPUT_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "task_context": {
            "type": "string",
            "description": "Summary of the current task and what has been completed so far.",
        },
        "decision_point": {
            "type": "string",
            "description": "The specific question or decision you need guidance on.",
        },
        "options_considered": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Options you have already considered and why each is insufficient.",
        },
    },
    "required": ["task_context", "decision_point"],
}


def tool_definition() -> dict[str, Any]:
    return {
        "name": ASK_ADVISOR_NAME,
        "description": ASK_ADVISOR_DESCRIPTION,
        "input_schema": ASK_ADVISOR_INPUT_SCHEMA,
    }


def handle_ask_advisor(ctx: ToolContext, tool_input: dict[str, Any]) -> str:
    task_context = str(tool_input.get("task_context", "")).strip()
    decision_point = str(tool_input.get("decision_point", "")).strip()
    raw_opts = tool_input.get("options_considered")
    options: list[str] = []
    if isinstance(raw_opts, list):
        options = [str(x).strip() for x in raw_opts if str(x).strip()]
    if not task_context or not decision_point:
        return (
            "error: task_context and decision_point are required non-empty strings for ask_advisor."
        )
    request = AdvisorRequest(
        task_context=task_context,
        decision_point=decision_point,
        options_considered=options,
    )
    return advisor.consult(ctx.client, ctx.repo_root, ctx.config, request)
