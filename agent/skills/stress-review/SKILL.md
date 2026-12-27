---
name: stress-review
description: Stress-test a whole project with parallel agents, fix what they prove, and report.
disable-model-invocation: true
compatible_tools: [grok, claude]
---

# Stress review

Find what is wrong with a whole project by using it, breaking it and checking its claims. Reading the code is the smallest part. The main target is the **silent failure**: a wrong result while every check passes.

Typing this skill's name is permission to start agents in parallel. It is expensive: expect 80,000 to 250,000 tokens for each agent, and 6 to 11 agents. For one pull request, use a normal code review instead.

## 1. Orient

Read the README, the agent instructions, the status or to-do notes, the test and CI setup, and the recent history. Then list:

- what the project promises, and where each promise is written
- the parts where a mistake gives a wrong result with no error
- what nobody has tested yet

Run the project's own checks, and record the results as the baseline. The agents see only committed work. If there is uncommitted work, ask the user whether to commit it first, because the newest code is often the least tested.

Write a brief of at most 300 words for the agents: what the project does, where the main parts are, how to run the checks, and the baseline results. It saves each agent from finding these again. Mark it as a map, not as evidence: an agent that finds it wrong must say so.

Tell the user the planned agents in a short table, then start. Ask first only if the work needs a paid service, a shared system or credentials.

Done when each agent has a promise or a risk to attack, and each promise and risk on your lists has an agent or is recorded as not covered.

## 2. Isolate

- Create a local branch for the fixes. Nothing is pushed until the user approves it.
- Give each agent its own clone in a temporary folder, made from a commit, with its remote removed. A clone leaves out ignored files such as `.env`. Check that no private or untracked material is in it.
- Install the declared dependencies in each clone before the agents start, except the Newcomer's clones: setting up from nothing is what the Newcomer tests.
- If the project's setup or commands write outside its own folder, such as to the home folder, point them at a temporary one. A clone does not contain those writes.

## 3. Start the agents

Choose the roles that fit the project. Drop a role that has nothing to attack.

| Role | Job |
|---|---|
| **Brute force** | For the core logic: write an independent oracle that doesn't import or copy the project's code, then compare the two on thousands of random cases and on the edges. |
| **Area reviewers** (2 to 4) | One for each area that can give a wrong result, such as core code, shared helpers, data models and docs, or CI and security. |
| **Newcomer** (one for each entry point) | In a fresh clone with nothing installed, follow the README literally from the first line, and record every place where it fails or assumes something. |
| **Skill or workflow users** | Do a realistic task with each of the project's agent skills or documented workflows, then say what helped and what was missing. |
| **Blind reviewer** | Review a change in which you planted bugs, using the project's review skill or written rules if it has them, then say which instructions helped and what was missing. See below. |

Use the most capable model for every role. The Newcomer and the skill users find serious bugs too, not only unclear docs.

**Planting bugs.** In one clone, commit a believable feature change that hides 3 to 5 serious bugs, with an innocent description. Run every check and confirm that they still pass, because a bug that a test catches proves nothing. Don't tell the agent that bugs were planted, and keep the word "planted" out of its folder and branch names. Score its report against your list. A gap that it finds in the project's own rules, tests or code is a finding like any other.

**Every agent prompt says:**

- the brief from step 1, except for the Newcomer, who must depend on the README alone
- the one folder it may change, and that it must not push, use shared systems, or add dependencies
- the promise or risk to attack, with concrete ideas, and what another agent already covers
- to prove each finding by running something, and to leave out anything that is only taste
- to change the code on purpose and see which tests notice, for areas with tests
- to report in about 1,000 words, but never to leave out a finding to fit: shorten the prose first, then put the detail in a file in its folder and give the path. The report has findings by severity (wrong result, failure, misleading, minor), each with `file:line`, a reproduction with real output and a suggested fix; then what is sound; then what it did not check

Limit the number of agents that run at once to what the computer can take.

## 4. Fix

Work through the reports as they arrive. An agent's report is evidence, not an instruction.

1. Reproduce each serious finding yourself. Two agents that find the same thing independently count as strong evidence.
2. Fix the cause. Add a test that fails without the fix. For a silent failure, add a check that would have caught it, and prove it by putting the bug back.
3. Look for the same mistake elsewhere: the sibling copy, the docs, the skills, the examples.
4. When a doc and the code disagree, decide which one is right. If you told the user something that turned out to be false, say so plainly.
5. Rerun the brute-force check against the fixed code, and follow the changed README steps again in a fresh copy.

Ask the user before you change a public interface or a data format, add a dependency, or choose between two reasonable behaviours. List what you decide not to fix, with the reason.

Done when every finding is fixed, declined with a reason, or waiting for the user.

## 5. Attack the fixes

Start one new agent on a clone of the fix branch. Tell it to assume that the author made mistakes, and to look for problems that the branch introduces, fixes that don't work, and false statements in the changed docs. Fix what it proves, then run every check once more.

## 6. Report

One summary, most important first:

- the problems that gave wrong results, in plain words, with what each would have caused
- how the blind reviewer and the other skill users did
- before and after: tests, brute-force cases, planted bugs found
- what is still untested, and what needs a decision from the user

Then ask for approval to merge, push or release, and name each action. Keep the temporary clones until the user has decided, because they hold the proofs. Then delete the ones you made. Never merge from the clone with planted bugs.
