from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

from src.core.models import AgentConfig


@dataclass
class ToolContext:
    """Dependencies available to tool handlers (no globals)."""

    client: Any
    repo_root: Path
    config: AgentConfig
