---
name: cat-design
description: >-
  Use when building, changing, or reviewing a web or app interface, layout,
  styling, or frontend visuals. Reuse project design rules and verify web
  layouts with scripts/design-check.mjs or Android screens with the project's
  emulator or device workflow. Use for review-only requests such as "check
  this screen", "QA only", or "검수만 해줘". For discussion or preparation alone,
  deliver the requested advice or brief.
---

# cat-design

## Choose the working depth

- **Discussion or preparation.** Deliver the requested advice, brief or
  recommendations. Implementation and rendered verification are separate work.
- **Review an existing screen.** Skip steps 1–3. Reproduce relevant issues and
  report their location, conditions, impact and evidence using steps 4–5.
  A review-only request authorizes evidence gathering and a report only.
- **Bounded correction** (copy, spacing, one control). Reuse the current
  direction. Keep a few notes on intent, affected state and how to recheck it.
- **New or substantially recomposed screen.** Read the
  [creative workflow](references/creative-workflow.md) for a compact brief,
  first render and critique. For substantial public or multi-screen work,
  use the project's existing brief and keep the decisions and rechecks there.
  Use [the brief template](templates/BRIEF.md) when a new document is useful.
  Read only relevant sections for a small correction.

Use this procedure when another workflow such as `cat-god` calls it. Reuse the
brief or run record. Design work alone grants no authority to deploy, publish
or merge.

## 0. The project's own rules win

Read the existing design skill or rules (`AGENTS.md`, `CLAUDE.md`), design
documents (`DESIGN.md`, `docs/design/`), tokens and UI checks. Reuse the
project's components, theme and existing render checks. A project rule or
token takes precedence over the defaults here and in the vendored guides.

## 1. Lock the tokens (only when the project has none)

Choose the direction first, then use the
[token defaults](references/design-digest.md#token-defaults) for missing values.
For a growing project with no design document, use [the DESIGN.md template](templates/DESIGN.md)
and follow its [lint guidance](references/design-digest.md#token-defaults).

## 2. Choose the direction, then compose

For composition decisions, use the [design digest](references/design-digest.md).
Name the surface, set the reading order and primary action, and show the
direction in density, type and proportions. Ask about brand or audience only
when guessing would waste substantial work. Explore variants when a comparison
would settle an open direction. If the user named a product and the project
has no tokens, consult its matching entry in `vendor/hermes/popular-web-designs/templates/`
for design vocabulary. For specific UX questions,
`vendor/ui-ux-pro-max/GUIDE.md` documents its search tool. Skip `--persist`
to keep the project's existing source of truth.

## 3. Implement in the project's stack

Use the repo's framework and components. Create standalone HTML when the user
asks for it. Apply the [layout and accessibility defaults](references/design-digest.md#implementation-defaults)
where the project leaves gaps. For substantial copy or demos, use product
evidence. Plan the state change and reduced-motion behavior before adding
movement. Remove UI copy and decoration that serve no purpose.

## 4. Verify the changed states

Exercise the states relevant to the request. For text or layout changes,
use realistic long Korean and English strings at narrow widths. Cover empty,
loading, error or purchase states when affected. Record the route or actions,
test data and visible evidence of entry. If captures that should differ look
the same, confirm the data and transition first.

When saving or downloading is in scope, check the pre-action state and the
control's label. Capture the action and its success indicator. Reopen saved
data and check the persisted value. For a download, open the received file
and inspect its content. Use an existing test environment for actions that
change data. In review-only work, inspect production read-only. Label fixture
results as simulated and states that could not be reached as unverified.

### Web

For implementation, render affected screens at phone, tablet and desktop
widths. For a scoped review, use the relevant widths and themes. Run the
project's checker or:

    node scripts/design-check.mjs <url-or-file> [more ...] --out <dir>

This headless command uses a temporary browser profile. See
[browser setup](references/review-checklist.md#browser-setup) for portable
paths, browser discovery and the macOS Seatbelt boundary. In an authorized
Orca orchestration session, the coordinator owns renders and file workers
honor the no-browser constraint.

Inspect the clean and marked screenshots and sheet using the relevant
[visual checks](references/review-checklist.md#direction-and-fit). Markdown and JSON keep
original numbers and widths alongside grouped findings. Exit 1 means the
configured check failed. Exit 2 means a check could not be completed. A
passing check establishes the measured properties. Judge composition and
interaction on the rendered screen.

- For implementation or an authorized fix, clear measured errors and recheck
  the affected state. Document confirmed false positives, address relevant
  warnings and review `ai-*` observations in context.
- For existing findings or a visual-parity requirement, use
  [finding comparison, baselines or pixel comparison](references/review-checklist.md#finding-comparison).
- For changed forms, keyboard flow or motion, check the relevant parts of
  `vendor/web-design-guidelines/command.md`. For a requested web walkthrough,
  use the evidence sequence in `vendor/hermes/dogfood/GUIDE.md` in dev or
  staging. Ask before deleting data you did not create.

### Android

Use the project's existing emulator or device workflow to capture affected
states and exercise changed actions. Record build, Android version, device
or emulator, entry path and outcome. Report missing device coverage as
unverified. Web renders and static previews cover their own surfaces.

## 5. Report

Give affected states and widths or devices, evidence paths, concrete findings
or corrections and what remains unverified. Identify any simulated results.
For review-only findings, include reproducible conditions and user impact.

Upstream guides and licenses are listed in [vendor sources](vendor/SOURCES.md).
Use local tools for referenced workflows. Review scope and action evidence
draw on Garry Tan's [gstack qa-only 1.0.0](https://github.com/garrytan/gstack/blob/735065bcd832f862d73feb5e9f8bbc9199a572eb/qa-only/SKILL.md.tmpl) ([MIT](https://github.com/garrytan/gstack/blob/735065bcd832f862d73feb5e9f8bbc9199a572eb/LICENSE))
and Lauren Tan's pstack v0.15.51 [verification skill](https://github.com/cursor/plugins/blob/04a5bf5f4f06732e9802b35828ba074a2c94676c/pstack/skills/create-verification-skill/SKILL.md)
([MIT](https://github.com/cursor/plugins/blob/04a5bf5f4f06732e9802b35828ba074a2c94676c/pstack/LICENSE)). The short skill followed by conditional references
draws on Oh My Pi v19.5.1 [semantic compression](https://github.com/can1357/oh-my-pi/blob/79f8e4dc7fa2896ad049674eb65e46fb9105832a/.omp/skills/semantic-compression/SKILL.md)
([MIT](https://github.com/can1357/oh-my-pi/blob/79f8e4dc7fa2896ad049674eb65e46fb9105832a/LICENSE)).
