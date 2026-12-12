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

Write documents people can use: reports, proposals, guides, announcements,
emails and READMEs. Drafting an email does not authorize sending it.

## 1. Name the reader and outcome

Restate the goal, acceptance criteria and constraints in at most five lines.
Name the reader and what they should be able to decide or do after reading.
Infer routine details; ask only when blocked by something that cannot be found
or sensibly defaulted. Keep the requested format, length and factual scope.

Instruction order, highest first: what the user said in this conversation;
project instructions; this harness.

Write in the language the reader uses. For Korean output only, read
[references/korean-style.md](references/korean-style.md) before drafting.
For Word, HWP/HWPX, PDF or slides without an available format tool, prepare
supported text and report the format/rendering gap; do not reimplement a
file-format tool or claim that a plain-text draft is the requested formatted
deliverable.

## 2. Gather facts, then outline

Read the sources the user supplied before writing claims. Keep a compact
claim-to-source map with locations precise enough to check later. Preserve
names, identifiers, numbers, dates, qualifications and uncertainty. Mark any
claim not supported by a source **unverified** instead of inventing support.
Separate recommendations from facts; a confident tone is not evidence.

Outline around the reader's next action. Put the conclusion or requested
action on the first screen, followed by the reason and necessary details.
Choose structure by content: tables for comparisons, numbered lists for
steps, prose for reasoning. Do not force every section into the same shape.

## 3. Draft, then revise

Follow the outline and the reader's register. Explain unfamiliar terms when
they first matter, keep concrete subjects and verbs, and cut repetition.
Retain source traceability with citations or a short source note; when inline
citations would hinder an email or announcement, keep the map in review notes.
Do not silently turn an unverified claim into an assertion during revision.

Use a style sample only when the user provides or designates one for that
purpose. Match its sentence length, formality, word choice and rhythm where
they fit the reader. Take examples, facts, claims and first-person experiences
from the draft's own sources.

For Korean, apply [the Korean revision steps](references/korean-style.md) to
the draft or to the Korean text supplied for revision. Keep the intended
level of formality and change only the wording that needs editing.

Honor the requested output path and format. Without a requested path, use an
authorized existing notes folder or the system temporary folder (`$TMPDIR` or
`/tmp` on macOS and Linux, `$env:TEMP` on Windows). Do not add repository files
unless asked. Exclude secrets and private local paths from shared artifacts.

## 4. Verify the finished document

Run these checks on the actual final draft and revise what they reveal:

- **Cold reader:** read as someone with no conversation context. Could they
  act on it? List what they would still have to ask; resolve answerable gaps.
  This is an agent review, not evidence of testing with a real reader.
- **Facts:** every factual claim traces to a source or is visibly marked
  unverified. Recheck numbers, dates and qualifications after editing.
- **First screen:** the opening states the conclusion or requested action;
  record where it appears, or inspect the rendered first page when available.
- **Structure:** comparisons use tables, steps use numbers, reasoning uses
  prose where appropriate; record any deliberate exception and its reason.
- **Length:** check the requested limit. Otherwise justify the length by what
  the reader needs to act, and cut passages that add no usable information.
- **Language and format:** for Korean output, run the Korean style and rulebook
  self-checks on the final draft. Record unresolved items in the `cat-write`
  report. Use the format tool's rendering checks for a formatted artifact.

Keep brief review evidence beside the artifact or in the reply, as appropriate
to its format. A missing check stays **unverified**, not done. Do not equate
source review with independent confirmation that a source's claims are true.

## 5. Report

Return a phone-readable summary and the artifact path. List which checks ran,
what changed because of them (or that no change was needed), remaining
unverified claims and unanswered cold-reader questions. If work remains, give
the exact resume point: section, missing source or format check, and next step.

The optional style guidance draws on Siqi Chen's Humanizer 2.5.1, as adapted
by Nous Research in Hermes Agent v1.0.2.
[Hermes Humanizer](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/skills/creative/humanizer/SKILL.md),
[Humanizer MIT license](https://github.com/NousResearch/hermes-agent/blob/750c82d8c6ea29fe0d431cd71d4baef86692eb64/skills/creative/humanizer/LICENSE).
