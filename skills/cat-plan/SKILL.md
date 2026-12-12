---
name: cat-plan
description: >-
  Use only for an explicit /cat-plan request or a direct request to use this
  skill (for example, /cat-plan 기획서 or /cat-plan 계획서 써줘). Produce one
  evidence-grounded Markdown plan with testable acceptance criteria. Ordinary
  planning inside a coding task does not trigger it.
disable-model-invocation: true
---

# cat-plan

Turn a goal into one Markdown plan a reader can decide on and execute.
A planning-only request covers the plan and read-only evidence gathering.
Leave experiments, implementation, installation and external actions for
separate authorization.

## 1. Frame the work

Frame the goal, acceptance criteria and constraints in up to five lines.
Follow the user's request before project rules and this workflow. Ask only
when a decision blocks the plan and neither evidence nor a sensible default
settles it.

## 2. Establish the current state

Identify the user, action and current gap. Use the actual files, workflow,
tool output or versioned official docs before proposing new checks. Cite
exact locations and applicable dates, versions or configuration. Reconcile
conflicts and leave missing readiness evidence open.

Grade every current-state statement using the research vocabulary:

- **Observed**: measured or read directly in source at an identified revision.
- **Documented**: stated in an official source for the relevant version.
- **Inferred**: follows from named observed or documented facts.
- **Unknown**: not established; name the evidence needed to settle it.

Tie numbers to a stated measurement or source. Label proposed targets as
proposals, with a sourced or measured basis; do not invent budgets or dates.

## 3. Set criteria, compare options, then phase

Set acceptance criteria before phases. Specify inputs, method, expected
observation, failure condition and what the observation proves. Observe
behavior when the criterion concerns behavior. Match conditions and identify
checks needing time or later access. Compare viable
options, including keeping the current state, and recommend how to close the
gap. For an assumption that could change the choice, give the smallest
check and the decision for each outcome.

Give each phase a deliverable, owner, effort, prerequisites and exit
evidence. Reconcile totals with capacity. When replacing a working process,
name the decision owner, switch and recovery triggers, and how to preserve
work created during transition. Ask "This failed in a month: why?" and pair
credible failures with prevention or recovery. Consider destructive steps,
partial completion, lost access and stale observations where relevant.

## 4. Write one plan

Write in the reader's language. Lead with the recommendation, then give the
goal and non-goals, graded current state, options and reasoning, acceptance
criteria, phases, risks and evidence gaps. List up to five open decisions with
recommended answers, or write "None".

Use the project's existing notes folder when authorized to add repository
files; otherwise use the system temporary folder (`$TMPDIR` or `/tmp` on macOS
and Linux, `$env:TEMP` on Windows), as in `cat-research`. Honor a requested
output path. Do not add files to a repository unless the user asked for that.
Keep secrets, personal data and private absolute paths out of the document.

## 5. Verify and hand back

Read the finished plan cold and record a concrete walkthrough of its checks.
Make it possible to execute without the conversation. Reopen cited lines,
check the evidence grades, numbers, phase gates, totals and decisions, and
repair gaps. Mark unverified evidence and leave phase execution open.

Return a phone-readable summary, the artifact path and any exact resume point
(section, unresolved input and next action). For an authorized handoff, pass
the plan's file path and acceptance-criteria section to `cat-god`; pass the file
path and unknowns to `cat-research`. Do not copy content or auto-start a harness.

The investigation and decision guidance draws on Hermes Agent (Nous Research)
v1.0.2 and OmO (Yeongyu Kim) v5.1.106.
[Hermes spike 1.0.0, adapted from Lex Christopherson's GSD](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/skills/software-development/spike/SKILL.md),
[Hermes MIT license](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/LICENSE),
[OmO Codex ulw-plan](https://github.com/code-yeongyu/oh-my-openagent/blob/2ea7f380172dc794f239bc93a38e722e75f3a995/packages/omo-codex/plugin/components/ultrawork/skills/ulw-plan/SKILL.md),
[ultrawork component MIT license](https://github.com/code-yeongyu/oh-my-openagent/blob/2ea7f380172dc794f239bc93a38e722e75f3a995/packages/omo-codex/plugin/components/ultrawork/LICENSE).
