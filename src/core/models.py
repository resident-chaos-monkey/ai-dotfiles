from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class AdvisorRequest:
    """Payload for an advisor consultation (mirrors ask_advisor tool inputs)."""

    task_context: str
    decision_point: str
    options_considered: list[str] = field(default_factory=list)


@dataclass
class AgentConfig:
    """Runtime configuration loaded from environment."""

    executor_model: str
    advisor_model: str
    api_key: str
    max_executor_turns: int = 32
    executor_max_tokens: int = 8192
    advisor_max_tokens: int = 4096
