from __future__ import annotations

from pathlib import Path


def find_repo_root(start: Path | None = None) -> Path:
    """Return repository root (directory containing AGENTS.md and agent/priming/system.md)."""
    here = start or Path(__file__).resolve()
    for parent in [here, *here.parents]:
        agents = parent / "AGENTS.md"
        priming = parent / "agent" / "priming" / "system.md"
        if agents.is_file() and priming.is_file():
            return parent
    return Path.cwd()
