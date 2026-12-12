---
name: cat-god
description: >-
  Use only for an explicit /cat-god or 갓모드 (God mode) request. Carry one
  bounded task to completion against observable criteria, each checked by a
  command, and report the actual commands and output as evidence. Ordinary
  coding, planning and session resumption do not trigger it.
disable-model-invocation: true
---

# cat-god

Do one bounded task yourself within the user's permissions and project rules.

## 1. Goal and scope

State the goal and what is in and out of scope in a few lines. Keep literal
names, paths, formats and counts from the request. Infer routine details; ask
only when missing information blocks the work.

## 2. Observable completion criteria

Before changing anything, write each criterion as one check command and the
result it must produce:

```text
- [ ] <criterion> — `<command>` → <expected output or exit status>
```

Use existing project checks. For results observable only on a surface such as
a rendered page or installed app, name what you will open and what it must
show. For analysis or writing, inspect the deliverable itself.

In Claude Code the user can hold the session to these criteria with
`/goal <condition>` (https://code.claude.com/docs/en/goal); a separate model
judges the condition from the transcript after each turn.

## 3. Work, checking each criterion

For a reproducible bug, record the original symptom and failure reason from
an existing check, reproduction or failure record. Verify the same scenario
after the fix without reverting the user's work.

Run each affected check after the last relevant edit and compare its actual
result with the criterion. An unrelated passing test proves only its own
scope. For a shared rule or changed output, trace it to the consumers it
affects and verify those paths.

When a check fails, fix the cause and recheck against the same criterion. If
two fixes based on the same premise fail under the same conditions, pause.
Name the premise, make an observation that could disprove it, then decide
whether the approach still fits the evidence.

Ask first only before spending money, irreversible deletion, account-security
changes, or pushing, publishing, deploying or sending something the user did
not ask for.

## 4. Report with evidence

For each criterion, cite the command and actual output or the observation on
the requested surface. Name failures and unverified evidence, including any
earlier state or environment you could not observe. Call a task complete
only when its required criteria are proven.

## Only when needed

- **Handoff.** When another session or agent will continue the work, or you
  are resuming one, use [run records](references/run-records.md).
- **Independent review.** For hard work (many files, a shared interface, a
  deployment), ask a separate reviewer only what is missing against the
  completion criteria; see [independent review](references/independent-review.md).

The verification guidance draws on Hermes Agent (Nous Research) v1.0.2 and
OmO (Yeongyu Kim) v5.1.106.
[Hermes test-driven development 1.1.0, adapted from obra/superpowers](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/skills/software-development/test-driven-development/SKILL.md),
[Hermes MIT license](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/LICENSE),
[OmO Codex ulw-loop](https://github.com/code-yeongyu/oh-my-openagent/blob/2ea7f380172dc794f239bc93a38e722e75f3a995/packages/omo-codex/plugin/components/ulw-loop/skills/ulw-loop/SKILL.md),
[ulw-loop component MIT license](https://github.com/code-yeongyu/oh-my-openagent/blob/2ea7f380172dc794f239bc93a38e722e75f3a995/packages/omo-codex/plugin/components/ulw-loop/LICENSE).
The failed-premise and consumer checks draw on Lauren Tan's pstack v0.15.51
([premise](https://github.com/cursor/plugins/blob/04a5bf5f4f06732e9802b35828ba074a2c94676c/pstack/skills/principle-attack-the-premise/SKILL.md),
[blast radius](https://github.com/cursor/plugins/blob/04a5bf5f4f06732e9802b35828ba074a2c94676c/pstack/skills/blast-radius/SKILL.md), [MIT](https://github.com/cursor/plugins/blob/04a5bf5f4f06732e9802b35828ba074a2c94676c/pstack/LICENSE))
and Oh My Pi v19.5.1 ([reviewer](https://github.com/can1357/oh-my-pi/blob/79f8e4dc7fa2896ad049674eb65e46fb9105832a/packages/coding-agent/src/prompts/agents/reviewer.md),
[MIT](https://github.com/can1357/oh-my-pi/blob/79f8e4dc7fa2896ad049674eb65e46fb9105832a/LICENSE)).
