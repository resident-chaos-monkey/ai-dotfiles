from __future__ import annotations

import copy
from pathlib import Path
from types import SimpleNamespace
from typing import Any
from unittest.mock import MagicMock

import pytest
from src.core.config import load_config, with_overrides
from src.core.models import AdvisorRequest, AgentConfig
from src.core.paths import find_repo_root
from src.orchestration import advisor, executor
from src.tools.context import ToolContext
from src.tools.registry import build_default_registry


def test_load_config_executor_and_advisor_fallback_to_llm_model() -> None:
    env = {
        "LLM_MODEL": "claude-sonnet",
        "EXECUTOR_MODEL": "",
        "ADVISOR_MODEL": " ",
        "ANTHROPIC_API_KEY": "test-key",
    }
    cfg = load_config(env)
    assert cfg.executor_model == "claude-sonnet"
    assert cfg.advisor_model == "claude-sonnet"


def test_load_config_explicit_models_override_llm_model() -> None:
    env = {
        "LLM_MODEL": "claude-sonnet",
        "EXECUTOR_MODEL": "claude-executor",
        "ADVISOR_MODEL": "claude-advisor",
        "ANTHROPIC_API_KEY": "test-key",
    }
    cfg = load_config(env)
    assert cfg.executor_model == "claude-executor"
    assert cfg.advisor_model == "claude-advisor"


def test_load_config_missing_models_raises() -> None:
    with pytest.raises(ValueError, match="EXECUTOR_MODEL or LLM_MODEL"):
        load_config({"ANTHROPIC_API_KEY": "k"})


def test_load_config_missing_api_key_raises() -> None:
    with pytest.raises(ValueError, match="ANTHROPIC_API_KEY"):
        load_config({"LLM_MODEL": "x"})


def test_with_overrides() -> None:
    base = AgentConfig(executor_model="a", advisor_model="b", api_key="k")
    cfg = with_overrides(base, executor_model="c")
    assert cfg.executor_model == "c"
    assert cfg.advisor_model == "b"


def test_find_repo_root_points_at_agents_md() -> None:
    root = find_repo_root()
    assert (root / "AGENTS.md").is_file()


def test_fill_advisor_prompt_replaces_placeholders() -> None:
    template = "A\n__TASK_CONTEXT__\nB\n__DECISION_POINT__\nC\n__OPTIONS_CONSIDERED__"
    req = AdvisorRequest(
        task_context="ctx",
        decision_point="dec",
        options_considered=["one", "two"],
    )
    filled = advisor.fill_advisor_prompt(template, req)
    assert "ctx" in filled and "dec" in filled
    assert "- one" in filled and "- two" in filled


def test_fill_advisor_prompt_empty_options() -> None:
    template = "__OPTIONS_CONSIDERED__"
    req = AdvisorRequest(task_context="c", decision_point="d", options_considered=[])
    filled = advisor.fill_advisor_prompt(template, req)
    assert "(none listed)" in filled


def test_registry_dispatch_ask_advisor(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    captured: dict[str, object] = {}

    def fake_consult(
        client: object,
        repo_root: Path,
        config: object,
        request: AdvisorRequest,
    ) -> str:
        captured["client"] = client
        captured["repo_root"] = repo_root
        captured["config"] = config
        captured["request"] = request
        return "guidance"

    monkeypatch.setattr(advisor, "consult", fake_consult)

    reg = build_default_registry()
    cfg = AgentConfig(executor_model="e", advisor_model="a", api_key="k")
    ctx = ToolContext(client=object(), repo_root=tmp_path, config=cfg)
    out = reg.dispatch(
        ctx,
        "ask_advisor",
        {
            "task_context": "t",
            "decision_point": "d",
            "options_considered": ["x"],
        },
    )
    assert out == "guidance"
    req = captured["request"]
    assert isinstance(req, AdvisorRequest)
    assert req.task_context == "t"
    assert req.decision_point == "d"
    assert req.options_considered == ["x"]


def test_registry_unknown_tool() -> None:
    reg = build_default_registry()
    cfg = AgentConfig(executor_model="e", advisor_model="a", api_key="k")
    ctx = ToolContext(client=object(), repo_root=Path("."), config=cfg)
    assert "unknown tool" in reg.dispatch(ctx, "nope", {})


def test_consult_calls_messages_create(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    tpl = tmp_path / "advisor-consult.md"
    tpl.write_text("__TASK_CONTEXT__\n__DECISION_POINT__\n__OPTIONS_CONSIDERED__", encoding="utf-8")

    def fake_load(_repo: Path) -> str:
        return tpl.read_text(encoding="utf-8")

    monkeypatch.setattr(advisor, "load_advisor_template", fake_load)

    client = MagicMock()
    client.messages.create.return_value = SimpleNamespace(
        content=[SimpleNamespace(type="text", text="### Recommendation\nGo")]
    )
    cfg = SimpleNamespace(advisor_model="advisor-model", advisor_max_tokens=100)
    req = AdvisorRequest(task_context="tc", decision_point="dp", options_considered=["o1"])
    out = advisor.consult(client, tmp_path, cfg, req)
    assert "Recommendation" in out or "Go" in out
    client.messages.create.assert_called_once()
    kwargs = client.messages.create.call_args.kwargs
    assert kwargs["model"] == "advisor-model"
    assert "tc" in kwargs["messages"][0]["content"]
    assert "dp" in kwargs["messages"][0]["content"]


def test_run_executor_loop_tool_use_then_end_turn(monkeypatch: pytest.MonkeyPatch) -> None:
    tool_block = SimpleNamespace(
        type="tool_use",
        id="toolu_1",
        name="ask_advisor",
        input={"task_context": "t", "decision_point": "d"},
    )
    text_block = SimpleNamespace(type="text", text="thinking…")
    resp_tool = SimpleNamespace(stop_reason="tool_use", content=[text_block, tool_block])
    resp_end = SimpleNamespace(
        stop_reason="end_turn",
        content=[SimpleNamespace(type="text", text="done")],
    )

    class _FakeMessages:
        def __init__(self, responses: list[Any]) -> None:
            self._responses = responses
            self.calls: list[dict[str, Any]] = []

        def create(self, **kwargs: Any) -> Any:
            # Executor mutates `messages` after each call; snapshot args for assertions.
            self.calls.append(copy.deepcopy(kwargs))
            return self._responses.pop(0)

    class _FakeClient:
        def __init__(self, responses: list[Any]) -> None:
            self.messages = _FakeMessages(responses)

    client = _FakeClient([resp_tool, resp_end])

    cfg = AgentConfig(executor_model="exec", advisor_model="adv", api_key="k", max_executor_turns=5)
    repo_root = find_repo_root()

    def fake_consult(_client: object, _root: Path, _cfg: object, _req: AdvisorRequest) -> str:
        return "advisor says: pick A"

    monkeypatch.setattr(advisor, "consult", fake_consult)

    executor.run_executor_loop(
        client=client,
        config=cfg,
        repo_root=repo_root,
        user_task="Do something",
        max_turns=5,
    )
    assert len(client.messages.calls) == 2
    second_call = client.messages.calls[1]
    assert second_call["messages"][-1]["role"] == "user"
    tool_results = second_call["messages"][-1]["content"]
    assert any(b.get("type") == "tool_result" for b in tool_results)


def test_main_missing_task_returns_2(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_MODEL", "m")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "k")
    code = executor.main([])
    assert code == 2


def test_extract_text_empty_response_raises(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    def fake_load(_repo: Path) -> str:
        return "__TASK_CONTEXT__\n__DECISION_POINT__\n__OPTIONS_CONSIDERED__"

    monkeypatch.setattr(advisor, "load_advisor_template", fake_load)
    client = MagicMock()
    client.messages.create.return_value = SimpleNamespace(content=[])
    cfg = SimpleNamespace(advisor_model="adv", advisor_max_tokens=100)
    req = AdvisorRequest(task_context="tc", decision_point="dp")
    with pytest.raises(RuntimeError, match="no text blocks"):
        advisor.consult(client, tmp_path, cfg, req)


def test_load_advisor_template_missing_raises(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match="advisor-consult.md"):
        advisor.load_advisor_template(tmp_path)


def test_consult_raises_on_empty_advisor_model(tmp_path: Path) -> None:
    cfg = SimpleNamespace(advisor_model="", advisor_max_tokens=100)
    req = AdvisorRequest(task_context="tc", decision_point="dp")
    with pytest.raises(ValueError, match="advisor_model"):
        advisor.consult(MagicMock(), tmp_path, cfg, req)
