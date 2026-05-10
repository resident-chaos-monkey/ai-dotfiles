---
name: skill-creator
description: Create new skills, improve and iterate on existing skills, run evals to test skill quality, optimize a skill's description for better triggering accuracy, and package skills for distribution. Use whenever the user wants to create a skill from scratch, edit or improve an existing skill, measure skill performance, benchmark with variance analysis, or optimize how a skill triggers — even if they don't explicitly say "skill".
type: skill
metadata:
  tags: [skills, creator, authoring, evals, agent]
---

# Skill Creator

A skill for creating new skills and iteratively improving them using an eval/iterate loop.

At a high level, the process goes:

- Understand the skill's purpose and draft it
- Write 2-3 test prompts and run them with and without the skill
- Review outputs qualitatively and quantitatively with the user
- Improve based on feedback, repeat until satisfied
- Optionally optimize the description for better triggering accuracy

Figure out where the user is in this process and jump in. If they say "I want to make a skill for X", help narrow it down, write a draft, create test cases, run them, and iterate. If they already have a draft, go straight to the eval loop. Always be flexible — if the user says "just vibe with me", skip the formalities.

## Communicating with the user

Pay attention to context cues to calibrate explanations. Skills are used by people ranging from first-time terminal users to senior engineers. Default case:

- "evaluation" and "benchmark" — fine to use
- "JSON", "assertion", "subprocess" — explain briefly if you're unsure they know them

---

## Core Principles

### Concise is Key

The context window is a public good. **Default assumption: the agent is already smart.** Only add context it doesn't already have. Challenge each piece: does this paragraph justify its token cost?

Prefer concise examples over verbose explanations.

### Degrees of Freedom

Match specificity to the task's fragility:

- **High freedom (text instructions)**: Multiple valid approaches, context-dependent decisions
- **Medium freedom (pseudocode/scripts with parameters)**: Preferred pattern exists, some variation acceptable
- **Low freedom (specific scripts, few parameters)**: Fragile/error-prone operations, consistency critical

---

## Skill Anatomy & Progressive Disclosure

```
skill-name/
├── SKILL.md (required)
│   ├── YAML frontmatter (name, description, type required)
│   └── Markdown body
└── Bundled Resources (optional)
    ├── scripts/       — Executable code (TS/Python/Bash)
    ├── references/    — Documentation loaded into context as needed
    └── assets/        — Files used in output (templates, icons, fonts)
```

**SKILL.md frontmatter:**
- `name`, `description`, `type: skill` — required
- `metadata` (tags), `compatibility` — optional
- `name` + `description` determine when the skill triggers

**Progressive disclosure** — three-level loading:
1. **Metadata** (~100 words, always loaded): name + description
2. **SKILL.md body** (<500 lines, on trigger): main instructions and workflow
3. **Bundled resources** (as needed, unlimited): scripts execute without loading; reference files load as needed

For multiple domains/variants, keep core workflow in SKILL.md and move variant-specific details into reference files. Do NOT create extraneous files (README.md, CHANGELOG.md, etc.).

---

## Creating a Skill

### Capture Intent

Start by understanding the user's intent. The current conversation might already contain a workflow to capture (e.g., "turn this into a skill"). Extract answers from the conversation history first — tools used, steps taken, corrections made, input/output formats. The user fills gaps and confirms before proceeding.

Questions to ask:
1. What should this skill enable Claude to do?
2. When should this skill trigger? (what user phrases/contexts)
3. What's the expected output format?
4. Should we set up test cases? Skills with objectively verifiable outputs benefit from them; skills with subjective outputs (writing style, art) often don't.

### Interview & Research

Ask about edge cases, input/output formats, example files, success criteria, and dependencies. Wait to write test prompts until this is ironed out.

Check available MCPs — if useful for research, do it in parallel via subagents if available, otherwise inline.

### Write the SKILL.md

**Frontmatter:**
- `name`: kebab-case, must match directory name
- `description`: When to trigger + what it does. All "when to use" info goes here, not in the body.
- **Undertriggering warning**: Claude tends not to use skills when it could. Make descriptions slightly "pushy". Instead of "How to build a dashboard", write "How to build a dashboard. Use whenever the user mentions dashboards, data visualization, or wants to display any kind of data, even if they don't explicitly ask for a 'dashboard'."

**Writing style:**
- Use imperative form in instructions
- Explain the *why* rather than writing heavy-handed MUSTs — LLMs respond better to understood reasoning than rigid rules
- Keep it general; avoid over-fitting to specific examples
- Write a draft, step back, improve it

**Output patterns:**

Template (for strict requirements):
```markdown
ALWAYS use this exact template:
# [Title]
## Executive summary
[One paragraph]
## Recommendations
1. Specific recommendation
```

Examples (for quality-dependent output — communicates desired style better than descriptions):
```markdown
**Example 1:**
Input: Added user authentication with JWT tokens
Output: feat(auth): implement JWT-based authentication
```

**Workflow patterns:**

Sequential:
```markdown
This task involves these steps:
1. Analyze the form (run analyze.py)
2. Edit the mapping (edit fields.json)
3. Validate (run validate.py)
```

Conditional:
```markdown
1. Determine type:
   **Creating new content?** → Follow "Creation workflow"
   **Editing existing?** → Follow "Editing workflow"
```

### Test Cases

After the draft, create 2-3 realistic test prompts. Share them: "Here are a few test cases I'd like to try. Do these look right?"

Save to `evals/evals.json` (don't add assertions yet — do that in step 2 of the eval loop). See `references/schemas.md` for the full schema.

```json
{
  "skill_name": "example-skill",
  "evals": [
    {
      "id": 1,
      "prompt": "User's task prompt",
      "expected_output": "Description of expected result",
      "files": []
    }
  ]
}
```

---

## Running & Evaluating Test Cases

Read `references/eval-loop.md` for the full 5-step process. Key points:

- This is one continuous sequence — don't stop partway through
- Do NOT use `/skill-test` or any other testing skill
- Spawn all runs (with-skill AND baseline) in the **same turn** for parallelism
- Always generate the eval viewer BEFORE evaluating outputs yourself — get them in front of the user ASAP
- Organize results in `<skill-name>-workspace/` as a sibling to the skill directory, by `iteration-N/`

---

## Improving the Skill

### How to think about improvements

1. **Generalize from feedback.** We're creating a skill for many invocations, not just these examples. Avoid overfitting or oppressive MUSTs. If something is stubborn, try different metaphors or patterns.

2. **Keep the prompt lean.** Remove things not pulling their weight. Read transcripts (not just outputs) — if the skill makes the model waste time on unproductive steps, cut those parts.

3. **Explain the why.** Transmit your understanding of the task into the instructions. If you're writing ALWAYS or NEVER in all caps, that's a yellow flag — reframe with reasoning instead.

4. **Look for repeated work across test cases.** If all 3 test cases had the subagent independently writing a `create_chart.py`, bundle that script into `scripts/`. Write it once, tell the skill to use it.

### The iteration loop

1. Apply improvements
2. Rerun all test cases into `iteration-<N+1>/`, including baseline runs
3. Launch the reviewer with `--previous-workspace` pointing at the prior iteration
4. Wait for the user to review and report back
5. Read feedback.json, improve again, repeat

Stop when: the user is happy, all feedback is empty, or you're not making meaningful progress.

---

## Updating an Existing Skill

When the skill directory exists, read the current SKILL.md and bundled resources before making changes.

1. **Diagnose** — understand what needs improvement:
   - User reported a specific issue or gap
   - Skill struggled on certain tasks
   - New functionality needs to be added
   - Content is stale or inaccurate

2. **Scope the change** — keep edits minimal and targeted:
   - **Description not triggering correctly** → update frontmatter `description`
   - **Missing workflow or capability** → add new section or new reference file
   - **Instructions too vague** → add concrete examples, templates, or scripts
   - **SKILL.md too long (>500 lines)** → extract sections into `references/`
   - **Bundled resource outdated** → update the specific script, reference, or asset

3. **Preserve what works** — touch only the files and lines required.

4. **Re-test** — verify the change handles the original issue without regressions.

---

## Advanced: Blind Comparison

For rigorous comparisons between two skill versions, read `agents/comparator.md` and `agents/analyzer.md`. The idea: give two outputs to an independent agent without revealing which skill produced which, let it judge quality, then analyze why the winner won.

Optional — the human review loop is usually sufficient.

---

## Description Optimization

After creating or improving a skill, offer to optimize the description for better triggering accuracy. Read `references/description-optimization.md` for the full process.

**How triggering works:** Skills appear in Claude's `available_skills` list with their name + description, and Claude decides whether to consult a skill based on that description alone. Claude only consults skills for tasks it can't handle on its own — simple one-step queries may not trigger even when the description matches well. Complex, multi-step, or specialized queries reliably trigger when the description matches.

Eval queries for description optimization should therefore be substantive enough that Claude would actually benefit from consulting a skill.

---

## Packaging

If the `present_files` tool is available:
```bash
python -m scripts.package_skill <path/to/skill-folder>
```
Direct the user to the resulting `.skill` file so they can install it.

---

## Environment Notes

### Claude.ai

No subagents, possibly no display:

- **Running test cases**: Read the SKILL.md, then follow its instructions yourself to accomplish the test prompt, one at a time. Skip baseline runs.
- **Reviewing results**: Can't open browser — present results in conversation. Show prompt + output for each test case. Ask for feedback inline.
- **Benchmarking**: Skip quantitative benchmarking. Focus on qualitative feedback.
- **Description optimization**: Requires `claude -p` via Claude Code CLI. Skip on Claude.ai.
- **Updating an existing skill**: Copy to `/tmp/skill-name/` before editing (installed path may be read-only). Preserve the original directory name and `name` frontmatter field.

### Cowork

Subagents available, no browser/display:

- Generate the eval viewer with `--static <output_path>` to write a standalone HTML file, then share a link.
- After runs: ALWAYS generate the eval viewer using `generate_review.py` BEFORE evaluating outputs yourself.
- Feedback: "Submit All Reviews" downloads `feedback.json` — read it from there.
- Description optimization (`run_loop.py`) works via subprocess.
- Updating: follow the Claude.ai update guidance above.

---

## Reference Files

| File | Purpose |
|------|---------|
| `references/eval-loop.md` | Full 5-step eval execution process with subagent prompts and shell commands |
| `references/description-optimization.md` | Description optimization loop steps 1–4 |
| `references/schemas.md` | JSON schemas for evals.json, grading.json, benchmark.json, etc. |
| `agents/grader.md` | Grader subagent: evaluates assertions against transcripts and outputs |
| `agents/comparator.md` | Blind comparator: A/B comparison without knowing which skill produced which output |
| `agents/analyzer.md` | Post-hoc analyzer: why the winner won; also analyzes benchmark patterns |
