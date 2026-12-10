# Independent review before completion

Use only for an explicitly invoked cat-god durable run, after the worker's own
checks pass. A compact run or ordinary request does not acquire a reviewer.
It costs a full extra agent run, which is why it is limited to explicit durable
runs. Before reporting completion, obtain one independent review from a
separate agent with a different provider and model family.

## Select and launch one reviewer

Use the [runtime rules](../SKILL.md#runtime) to select the launch path: a
separate read-only worker through Orca's `orchestration` skill in Orca, or the
existing Paseo agent path in Paseo. Standalone runs keep the local run record
and checks.
Both the reviewer's provider and actual model family must differ from the
worker's. Two provider adapters can serve the same family. If the worker is
Codex, choose a different family rather than another GPT model on a different
adapter.

- **Orca.** Follow the bundled `orchestration` skill. Choose an available
  different agent that meets the provider and model family requirement.
  Give that worker a read-only review brief for the actual work path, without
  permission to edit files. Use a supported read-only mode when available.
- **Paseo.** Read the current profile list and every profile's notes. Prefer an
  eligible profile whose notes designate independent review. If no such
  profile exists, discover available providers and models. Use the installed
  base Paseo skill or current tool schemas for launch details. Materialize the
  chosen profile's provider/model and any mode, thinking and feature settings
  into the agent call. Use a supported read-only mode when available and give
  the reviewer the actual work path and a separate read-only role.

Use discovered agent and model IDs. If no eligible reviewer is available, say
"Independent review unavailable: no eligible different-provider/model-family reviewer."
and finish with the worker's checks. Report a launch, quota or tool failure as
unavailable review, not as no findings; do not retry it indefinitely.

Pause edits while the reviewer checks the files. Another writer changing them
invalidates the review's basis.

## Reviewer brief

Supply the following brief with the actual task statement, acceptance criteria,
work path and changed-file list filled in. Include applicable project constraints
and existing check commands. Share requirements and artifacts, not the worker's
reasoning or a desired verdict.

> Independently review this work against the supplied task and acceptance
> criteria. Read the changed files and relevant callers/tests in the work path,
> and run the existing checks without editing files. Preserve unrelated work;
> use the supplied scope and constraints. Look for concrete contract defects:
> unhandled edge cases, wrong error behavior, violated invariants, or tests that
> fail to exercise what they claim. Do not rewrite the solution or offer style
> opinions. Return a list of findings. For each, give file and line, severity,
> what is wrong, and a reproducible input/command with expected versus observed
> behavior. Distinguish an untested concern from an observed defect. If there
> are none, explicitly return "no findings" and the checks run and their limits.

## Verify claims and close the loop

Treat each finding as a claim. Reproduce it against the current files before
editing. Fix confirmed in-scope defects and re-run the affected checks plus the
worker's completion verification. Record unconfirmed claims and the evidence
or reason for rejecting them; do not count them as fixes.

Use a second and final exchange with the same reviewer only when fixes or
unresolved claims need a recheck. Supply the updated changed files and check
evidence. Never request a third round. Report findings still open after the
second, and leave any unmet acceptance criterion unfinished. Record the actual
reviewer agent/provider/model, review rounds, findings, confirmed fixes,
unconfirmed claims with reasons and final checks in the existing RUN.md; the record helper needs no new metadata field. Include the
review outcome and final verification in the handback. In Orca, follow
`orchestration` for worker completion and cleanup. In Paseo, archive only
helpers this run owns when their work is complete.
