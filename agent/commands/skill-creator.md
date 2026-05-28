---
title: Skill Creator
name: skill-creator
type: command
compatible_tools: [cursor, copilot, claude]
description: Create or update an agent skill with proper structure, SKILL.md authoring, bundled resources, and validation
metadata:
  tags: [skills, creator, authoring, agent]
---

# Skill Creator

Create or update an agent skill.

## About Skills

Skills are modular, self-contained packages that extend an AI agent's capabilities with specialized knowledge, workflows, and tools. They transform a general-purpose agent into a specialized one with procedural knowledge no model can fully possess.

Skills provide:
1. Specialized workflows — multi-step procedures for specific domains
2. Tool integrations — instructions for working with specific file formats or APIs
3. Domain expertise — project-specific knowledge, schemas, business logic
4. Bundled resources — scripts, references, and assets for complex and repetitive tasks

## Core Principles

### Concise is Key

The context window is a public good. **Default assumption: the agent is already very smart.** Only add context it doesn't already have. Challenge each piece: "Does this paragraph justify its token cost?"

Prefer concise examples over verbose explanations.

### Degrees of Freedom

Match specificity to the task's fragility:

- **High freedom (text instructions)**: Multiple valid approaches, context-dependent decisions
- **Medium freedom (pseudocode/scripts with parameters)**: Preferred pattern exists, some variation acceptable
- **Low freedom (specific scripts, few parameters)**: Fragile/error-prone operations, consistency critical

### Skill Anatomy

```
skill-name/
├── SKILL.md (required)
│   ├── YAML frontmatter (required: name, description, type)
│   └── Markdown body (required)
└── Bundled Resources (optional)
    ├── scripts/       — Executable code (TS/Python/Bash)
    ├── references/    — Documentation loaded into context as needed
    └── assets/        — Files used in output (templates, icons, fonts)
```

**SKILL.md frontmatter:**
- `name`, `description`, `type: skill` — required
- `metadata` (author, tags), `compatible_tools` — optional
- `name` + `description` determine when the skill triggers — be clear and comprehensive

**Bundled resources:**
- **Scripts** (`scripts/`): Deterministic/repetitive tasks. Token efficient; may run without loading into context.
- **References** (`references/`): Documentation loaded as needed. Keeps SKILL.md lean. No duplication with SKILL.md.
- **Assets** (`assets/`): Files for output (templates, images, fonts). Not loaded into context.

Do NOT create extraneous files (README.md, CHANGELOG.md, etc.).

### Progressive Disclosure

Three-level loading: metadata (~100 words, always loaded) → SKILL.md body (<5k words, on trigger) → bundled resources (as needed, unlimited).

Keep SKILL.md under 500 lines. When splitting content into reference files, describe clearly in SKILL.md when to read them. Keep references one level deep.

**Key principle:** For skills with multiple variations, keep core workflow and selection guidance in SKILL.md. Move variant-specific details into reference files.

## Process

Determine whether to create or update:

- **Skill directory does not exist** → follow the full process (Steps 1–6)
- **Skill directory exists** → skip to "Updating an Existing Skill" below

### Creating a New Skill

#### Step 1: Understand with Concrete Examples

Skip only when usage patterns are clearly understood. Ask targeted questions:

- "What functionality should the skill support?"
- "Can you give examples of how this skill would be used?"
- "What would a user say that should trigger this skill?"

Start with the most important questions; follow up as needed.

#### Step 2: Plan Reusable Contents

For each example, consider how to execute from scratch and what would help when executing repeatedly:

- Repetitive code → `scripts/` (e.g. `scripts/rotate_pdf.py`)
- Common boilerplate → `assets/` (e.g. `assets/hello-world/` template)
- Rediscovered knowledge → `references/` (e.g. `references/schema.md`)

#### Step 3: Scaffold the Skill

Create the directory structure directly. Only create subdirectories the skill actually needs.

Use this SKILL.md template:

```markdown
---
name: <skill-name>
description: <What the skill does AND when to use it — specific scenarios, file types, or tasks that trigger it.>
type: skill
metadata:
  author: "<team or individual>"
  tags: [<relevant, tags>]
---

# <Skill Title>

<1-2 sentences explaining what this skill enables>

## <First main section>

<Choose a structure that fits:
- Workflow-Based: step-by-step procedures
- Task-Based: different operations
- Reference/Guidelines: standards and specs
- Capabilities-Based: interrelated features>
```

#### Step 4: Implement and Write

The skill is for another AI agent instance. Include non-obvious procedural knowledge, domain-specific details, and reusable assets.

**Resources first:** Begin with resources from Step 2. This may require user input (brand assets, API docs, etc.). Test scripts by running them.

**SKILL.md body:**
- Use imperative/infinitive form
- `name`: kebab-case, must match directory name
- `description`: Primary trigger. Include what AND when. All "when to use" info goes here, not in body.
- `type`: must be `skill`

#### Step 5: Validate

Check your skill structure manually:

- [ ] `SKILL.md` exists and has required frontmatter (`name`, `description`, `type: skill`)
- [ ] `name` in frontmatter matches the directory name (kebab-case)
- [ ] Files in `scripts/` use allowed extensions: `.ts`, `.js`, `.py`, `.sh`, `.bash`, `.md`
- [ ] Files in `references/` are `.md` only
- [ ] Files in `assets/` use allowed extensions: `.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.json`, `.csv`, `.txt`, `.md`
- [ ] No extraneous files (no `README.md`, `CHANGELOG.md`, etc.)
- [ ] `SKILL.md` is under 500 lines

#### Step 6: Test and Iterate

Use the skill on real tasks, notice struggles or inefficiencies, then implement changes and validate again.

### Updating an Existing Skill

When the skill directory already exists, read the current SKILL.md and bundled resources before making changes.

1. **Diagnose** — understand what needs improvement:
   - User reported a specific issue or gap
   - Skill was tested and struggled on certain tasks
   - New functionality needs to be added
   - Content is stale or inaccurate

2. **Scope the change** — keep edits minimal and targeted:
   - **Description not triggering correctly** → update frontmatter `description` with better trigger keywords
   - **Missing workflow or capability** → add new section to SKILL.md body or new reference file
   - **Instructions too vague** → add concrete examples, templates, or scripts
   - **SKILL.md too long (>500 lines)** → extract sections into `references/` files
   - **Bundled resource outdated** → update the specific script, reference, or asset

3. **Preserve what works** — do not rewrite sections that are functioning well. Touch only the files and lines required.

4. **Re-test** — verify the updated skill handles the original issue and hasn't regressed on other tasks.

## Design Patterns

### Workflow Patterns

**Sequential:** Break complex tasks into clear steps with an overview at the top of SKILL.md:

```markdown
Filling a PDF form involves these steps:

1. Analyze the form (run analyze_form.py)
2. Create field mapping (edit fields.json)
3. Validate mapping (run validate_fields.py)
4. Fill the form (run fill_form.py)
5. Verify output (run verify_output.py)
```

**Conditional:** Guide through decision points:

```markdown
1. Determine the modification type:
   **Creating new content?** → Follow "Creation workflow" below
   **Editing existing content?** → Follow "Editing workflow" below

2. Creation workflow: [steps]
3. Editing workflow: [steps]
```

### Output Patterns

**Template pattern** — for strict requirements:

```markdown
ALWAYS use this exact template structure:

# [Analysis Title]
## Executive summary
[One-paragraph overview]
## Key findings
- Finding 1 with data
## Recommendations
1. Specific recommendation
```

**Flexible template** — when adaptation is useful, provide a sensible default but say "use your best judgment" and "adjust sections as needed."

**Examples pattern** — for quality-dependent output, provide input/output pairs:

```markdown
**Example 1:**
Input: Added user authentication with JWT tokens
Output:
feat(auth): implement JWT-based authentication

Add login endpoint and token validation middleware
```

Examples communicate desired style more clearly than descriptions alone.
