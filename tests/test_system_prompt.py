from __future__ import annotations

from pathlib import Path

import pytest
from src.orchestration.executor import build_system_prompt


def _write_priming(root: Path, *, system: str = "# System\nGlobal policy.") -> None:
    (root / "agent" / "priming").mkdir(parents=True)
    (root / "agent" / "priming" / "system.md").write_text(system, encoding="utf-8")


def _write_escalation(root: Path, *, escalation: str = "# Escalation\nRule.") -> None:
    (root / "agent" / "rules").mkdir(parents=True)
    (root / "agent" / "rules" / "advisor-escalation.md").write_text(escalation, encoding="utf-8")


def test_build_system_prompt_contains_system_and_escalation(tmp_path: Path) -> None:
    _write_priming(tmp_path)
    _write_escalation(tmp_path)
    prompt = build_system_prompt(tmp_path)
    assert "Global policy." in prompt
    assert "Escalation" in prompt


def test_build_system_prompt_includes_advisor_mode_notice(tmp_path: Path) -> None:
    _write_priming(tmp_path)
    _write_escalation(tmp_path)
    prompt = build_system_prompt(tmp_path)
    assert "advisor mode" in prompt


def test_build_system_prompt_raises_on_missing_system_md(tmp_path: Path) -> None:
    _write_escalation(tmp_path)
    with pytest.raises(FileNotFoundError, match="system.md"):
        build_system_prompt(tmp_path)


def test_build_system_prompt_raises_on_missing_escalation_md(tmp_path: Path) -> None:
    _write_priming(tmp_path)
    with pytest.raises(FileNotFoundError, match="advisor-escalation.md"):
        build_system_prompt(tmp_path)
