# Description Optimization

Steps for optimizing a skill's description for better triggering accuracy.

---

## Step 1: Generate trigger eval queries

Create 20 eval queries — a mix of should-trigger and should-not-trigger. Save as JSON:

```json
[
  {"query": "the user prompt", "should_trigger": true},
  {"query": "another prompt", "should_trigger": false}
]
```

The queries must be realistic — something a Claude Code or Claude.ai user would actually type. Not abstract requests, but concrete, specific ones with detail. For instance: file paths, personal context about the user's job or situation, column names, company names, URLs. A little bit of backstory. Some might be lowercase or contain abbreviations, typos, or casual speech. Use a mix of lengths, and focus on edge cases rather than making them clear-cut.

**Bad:** `"Format this data"`, `"Extract text from PDF"`, `"Create a chart"`

**Good:** `"ok so my boss just sent me this xlsx file (its in my downloads, called something like 'Q4 sales final FINAL v2.xlsx') and she wants me to add a column that shows the profit margin as a percentage. The revenue is in column C and costs are in column D i think"`

For **should-trigger queries** (8-10): think about coverage — different phrasings of the same intent, some formal and some casual. Include cases where the user doesn't explicitly name the skill or file type but clearly needs it. Include uncommon use cases and cases where this skill competes with another but should win.

For **should-not-trigger queries** (8-10): the most valuable are near-misses — queries that share keywords or concepts with the skill but actually need something different. Adjacent domains, ambiguous phrasing where a naive keyword match would trigger but shouldn't, and cases where the query touches on something the skill does but in a context where another tool is more appropriate. Don't make these obviously irrelevant ("Write a fibonacci function" as a negative for a PDF skill is too easy — it doesn't test anything).

---

## Step 2: Review with user

Present the eval set using the HTML template:

1. Read the template from `assets/eval_review.html`
2. Replace the placeholders:
   - `__EVAL_DATA_PLACEHOLDER__` → the JSON array of eval items (no quotes — it's a JS variable assignment)
   - `__SKILL_NAME_PLACEHOLDER__` → the skill's name
   - `__SKILL_DESCRIPTION_PLACEHOLDER__` → the skill's current description
3. Write to a temp file (e.g., `/tmp/eval_review_<skill-name>.html`) and open it: `open /tmp/eval_review_<skill-name>.html`
4. The user can edit queries, toggle should-trigger, add/remove entries, then click "Export Eval Set"
5. The file downloads to `~/Downloads/eval_set.json` — check for the most recent version if there are multiple (e.g., `eval_set (1).json`)

This step matters — bad eval queries lead to bad descriptions.

---

## Step 3: Run the optimization loop

Tell the user: "This will take some time — I'll run the optimization loop in the background and check on it periodically."

Save the eval set to the workspace, then run in the background:

```bash
python -m scripts.run_loop \
  --eval-set <path-to-trigger-eval.json> \
  --skill-path <path-to-skill> \
  --model <model-id-powering-this-session> \
  --max-iterations 5 \
  --verbose
```

Use the model ID from your system prompt (the one powering the current session) so the triggering test matches what the user actually experiences.

While it runs, periodically tail the output to give the user updates on which iteration it's on and what the scores look like.

**What the loop does internally:** Splits the eval set into 60% train and 40% held-out test, evaluates the current description (running each query 3 times for a reliable trigger rate), then calls Claude to propose improvements based on what failed. Re-evaluates each new description on both train and test, iterating up to 5 times. When done, it opens an HTML report in the browser and returns JSON with `best_description` — selected by test score rather than train score to avoid overfitting.

---

## Step 4: Apply the result

Take `best_description` from the JSON output and update the skill's SKILL.md frontmatter. Show the user before/after and report the scores.
