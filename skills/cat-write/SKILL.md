---
name: cat-write
description: >-
  Use only for an explicit /cat-write request or a direct request to use this
  skill. Draft and revise reader-facing documents with source checks and a
  cold-reader review. Ordinary replies, code comments and commit messages do
  not trigger it.
disable-model-invocation: true
---

# cat-write

Write reports, proposals, guides, announcements, emails and READMEs.
Sending requires its own authorization.

## 1. Name the reader and outcome

In up to five lines, name the goal, acceptance criteria, constraints, reader
and their next action. Follow the user's request before project rules and
this workflow. Infer routine details and ask only about blocking unknowns.
Keep the reader's language and the requested length, format and factual scope.
For Korean output, read [the Korean guide](references/korean-style.md).
For Word, HWP/HWPX, PDF or slides without a format tool, provide supported text
and report the unavailable deliverable or render check.

## 2. Gather facts, then outline

Read the supplied sources first. Map claims to precise locations, keep
names, identifiers, quantities, dates and qualifications, and mark
unsupported claims **unverified**. Label recommendations and facts.
Lead with the conclusion or requested action. Use tables for comparisons,
numbered lists for steps and prose for reasoning where they fit.

## 3. Draft, then revise

Use the reader's register, concrete verbs and brief definitions. Carry the
source map into citations, a source note or review notes as the format allows.

Use a style sample only when the user provides or designates one for that
purpose. Match its sentence length, formality, word choice and rhythm where
they fit the reader. Take examples, facts, claims and first-person experiences
from the draft's own sources.

For Korean, apply [the Korean revision steps](references/korean-style.md) to
the draft or to the Korean text supplied for revision. Keep the intended
level of formality and change only the wording that needs editing.

Use the requested output path. Otherwise use an authorized notes folder or
the system temporary folder (`$TMPDIR` or `/tmp` on macOS/Linux, `$env:TEMP` on
Windows). Repository additions need user authorization. Keep secrets
and private paths out of shared artifacts.

## 4. Verify the finished document

Read the final draft as someone without the conversation. Verify the opening,
what the reader needs to act, the structure and length, and the source of
each claim. Recheck numbers, dates and qualifications after editing. Record
unanswered questions and deliberate format exceptions. Apply the Korean
guide's self-checks for Korean and the format tool's render checks for
formatted output. Record missing checks as **unverified**. The cold read is
an agent review, and source review establishes traceability.

## 5. Report

Return a phone-readable summary and artifact path, with checks, corrections
and remaining evidence gaps. Name the section and next action for open work.

The optional style guidance draws on Siqi Chen's Humanizer 2.5.1, as adapted
by Nous Research in Hermes Agent v1.0.2.
[Hermes Humanizer](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/skills/creative/humanizer/SKILL.md),
[Humanizer MIT license](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/skills/creative/humanizer/LICENSE).
