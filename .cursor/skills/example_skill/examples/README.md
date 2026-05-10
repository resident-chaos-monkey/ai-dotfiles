# Examples

Worked input/output pairs that show the skill behaving correctly. Reference these when testing or iterating on the skill.

---

## Example 1 — summarize `src/core/config.py`

**Input:**
```
file_path: src/core/config.py
focus: (none)
```

**Expected output:**
```markdown
## Summary: config.py

**Purpose:** Load agent runtime configuration from environment variables, applying fallbacks and validating required fields.

**Key components:**
- `load_config(environ)`: reads env vars, applies fallback chain (EXECUTOR_MODEL → LLM_MODEL), validates non-empty api_key and models
- `with_overrides(base, **kwargs)`: returns an immutable copy of AgentConfig with selected fields replaced

**Notable patterns / constraints:**
- All config is sourced from environment variables — no config files on disk
- Both EXECUTOR_MODEL and ADVISOR_MODEL fall back to LLM_MODEL if blank or absent
- Values are string-stripped to handle accidental whitespace
```

---

## Example 2 — summarize with focus

**Input:**
```
file_path: src/orchestration/executor.py
focus: tool handling
```

**Expected output:**
```markdown
## Summary: executor.py (focus: tool handling)

**Purpose:** Core executor loop that drives the model conversation, dispatches tool calls, and feeds results back.

**Key components (tool handling):**
- `run_executor_loop`: iterates up to max_turns; on stop_reason="tool_use" dispatches each tool block via registry
- `registry.dispatch`: routes by tool name, returns string payload; exceptions caught and surfaced as error strings to the model

**Notable patterns / constraints:**
- All tool errors are caught via broad Exception handler and returned as "error: tool X failed: ..." strings — they do not halt the loop
- Tool results are appended as a user message in the conversation history, not as a separate channel
```

