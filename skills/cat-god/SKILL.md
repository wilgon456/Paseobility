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

Finish one bounded task and prove it. God mode is a way of working, not extra
permissions or a different model. Work on your own inside the user's request
and the project's instructions.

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

Prefer the project's own tests, builds, linters and scripts. When no command
can observe the result (a rendered page, an installed app), name the exact
thing you will open and what it must show. An analysis or writing task stops at
its deliverable; do not invent runtime checks for it.

In Claude Code the user can hold the session to these criteria with
`/goal <condition>` (https://code.claude.com/docs/en/goal); a separate model
judges the condition from the transcript after each turn.

## 3. Work, checking each criterion

For a reproducible bug, use an existing check or reproduction to record the
original symptom and reason for failure when the earlier state is available.
Recheck the same scenario under matching conditions after the fix. Use an
existing record of the failure if reproduction would require reverting the
user's work.

Make the change, then run each criterion's command. A criterion passes only
when its command ran after your last relevant edit and printed the expected
result. A tool's successful return, an unrelated passing test or a ticked TODO
is not that evidence. When a check fails, fix the cause and run it again; a
failing check does not change the criterion. When a later edit could affect a
criterion that already passed, run its check again.

Ask first only before spending money, irreversible deletion, account-security
changes, or pushing, publishing, deploying or sending something the user did
not ask for.

## 4. Report with evidence

For each criterion, give the command you ran and the relevant lines of its
actual output. Identify what the test covers and include any result observed
where the user needs the change to work. Name what failed or remains
unverified and why, including any earlier state or requested environment
you could not observe. Do not report the task complete while a required
criterion is unproven.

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
