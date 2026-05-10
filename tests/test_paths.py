from __future__ import annotations

from pathlib import Path

from src.core.paths import find_repo_root


def test_find_repo_root_from_nested_subdir() -> None:
    # Starting from a file deep inside src/ should still walk up to the repo root.
    nested_file = Path(__file__).resolve().parent.parent / "src" / "core" / "config.py"
    root = find_repo_root(start=nested_file)
    assert (root / "AGENTS.md").is_file()
    assert (root / "agent" / "priming" / "system.md").is_file()


def test_find_repo_root_falls_back_to_cwd_when_anchors_absent(tmp_path: Path) -> None:
    # tmp_path has neither anchor file; should return Path.cwd().
    result = find_repo_root(start=tmp_path)
    assert result == Path.cwd()


def test_find_repo_root_requires_both_anchors(tmp_path: Path) -> None:
    # Only AGENTS.md present, no agent/priming/system.md — should NOT match tmp_path.
    (tmp_path / "AGENTS.md").write_text("stub", encoding="utf-8")
    result = find_repo_root(start=tmp_path)
    assert result != tmp_path
