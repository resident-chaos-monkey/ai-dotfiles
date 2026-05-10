# Tests

Eval cases for this skill. Each test defines an input, the expected output behavior, and a pass/fail criterion.

---

## Test 1 — basic summary covers required fields

**Input:** `file_path: src/core/config.py`

**Criterion:** Output contains all four required sections: `Purpose`, `Key components`, `Notable patterns`, and is ≤ 20 lines.

**Pass:** All sections present, no raw code blocks pasted.

---

## Test 2 — focus narrows output

**Input:** `file_path: src/orchestration/executor.py`, `focus: tool handling`

**Criterion:** Output emphasizes tool dispatch; does not discuss unrelated code (e.g., system prompt building, CLI entrypoint).

**Pass:** Word "tool" appears in Key components; sections not related to tool handling are absent or brief.

---

## Test 3 — generated file is flagged

**Input:** `file_path: output/context/agent-context.md`

**Criterion:** Output notes in "Notable patterns" that the file is generated (do not hand-edit).

**Pass:** Summary explicitly states the file is generated and points to `make sync-context`.

