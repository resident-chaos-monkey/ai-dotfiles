from __future__ import annotations

import os
from dataclasses import replace

from src.core.models import AgentConfig


def _strip_or_none(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def load_config(environ: dict[str, str] | None = None) -> AgentConfig:
    """Load config from *environ* (defaults to ``os.environ``).

    ``EXECUTOR_MODEL`` and ``ADVISOR_MODEL`` fall back to ``LLM_MODEL`` when unset or empty.
    ``ANTHROPIC_API_KEY`` is required for Anthropic-backed runs.
    """
    env = environ if environ is not None else os.environ
    llm_model = _strip_or_none(env.get("LLM_MODEL"))
    executor = _strip_or_none(env.get("EXECUTOR_MODEL")) or llm_model
    advisor = _strip_or_none(env.get("ADVISOR_MODEL")) or llm_model
    if not executor:
        raise ValueError(
            "EXECUTOR_MODEL or LLM_MODEL must be set to a non-empty model id "
            "(e.g. claude-sonnet-4-20250514)."
        )
    if not advisor:
        raise ValueError(
            "ADVISOR_MODEL or LLM_MODEL must be set to a non-empty model id "
            "(e.g. claude-opus-4-20250514)."
        )
    api_key = _strip_or_none(env.get("ANTHROPIC_API_KEY"))
    if not api_key:
        raise ValueError("ANTHROPIC_API_KEY is required for advisor-enabled orchestration.")

    max_turns_raw = _strip_or_none(env.get("AGENT_MAX_TURNS"))
    max_turns = int(max_turns_raw) if max_turns_raw else 32

    return AgentConfig(
        executor_model=executor,
        advisor_model=advisor,
        api_key=api_key,
        max_executor_turns=max(1, max_turns),
    )


def with_overrides(base: AgentConfig, **kwargs) -> AgentConfig:
    """Return a copy of *base* with dataclass fields replaced."""
    return replace(base, **kwargs)
