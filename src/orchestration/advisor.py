from __future__ import annotations

from pathlib import Path
from typing import Any

from src.core.models import AdvisorRequest


def load_advisor_template(repo_root: Path) -> str:
    path = repo_root / "agent" / "prompts" / "commands" / "advisor-consult.md"
    if not path.is_file():
        raise FileNotFoundError(f"Advisor template missing: {path}")
    return path.read_text(encoding="utf-8")


def fill_advisor_prompt(template: str, request: AdvisorRequest) -> str:
    if request.options_considered:
        opts = "\n".join(f"- {o}" for o in request.options_considered)
    else:
        opts = "(none listed)"
    return (
        template.replace("__TASK_CONTEXT__", request.task_context)
        .replace("__DECISION_POINT__", request.decision_point)
        .replace("__OPTIONS_CONSIDERED__", opts)
    )


def _extract_text(response: Any) -> str:
    parts: list[str] = []
    for block in getattr(response, "content", []) or []:
        btype = getattr(block, "type", None)
        if btype == "text":
            parts.append(getattr(block, "text", "") or "")
    result = "\n".join(p for p in parts if p).strip()
    if not result:
        raise RuntimeError("advisor response contained no text blocks")
    return result


def consult(client: Any, repo_root: Path, config: Any, request: AdvisorRequest) -> str:
    """Run a single advisor Messages call and return plain-text guidance."""
    if not getattr(config, "advisor_model", None):
        raise ValueError("config.advisor_model is required")
    template = load_advisor_template(repo_root)
    user_content = fill_advisor_prompt(template, request)
    response = client.messages.create(
        model=config.advisor_model,
        max_tokens=int(getattr(config, "advisor_max_tokens", 4096)),
        messages=[{"role": "user", "content": user_content}],
    )
    return _extract_text(response)
