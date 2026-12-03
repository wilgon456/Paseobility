# Comparison and tournament mode in Orca

Use this method when the user explicitly requests competing answers, plans,
implementations, a debate or a cross-provider comparison. Load Orca's bundled
`orchestration` guide for the installed version before planning worker
operations. Confirm the required capabilities and the competitor and judge
lineup before dispatch. If the guide or a required capability, agent or model
is unavailable or unverifiable, report the specific gap and ask before
changing the lineup or comparison method.

1. **Prepare one brief and rubric.** Give every competitor the same question,
   source material, constraints, acceptance criteria, evidence requirements
   and output format. For work on a repository, give all competitors the same
   base revision. Give debate participants the same brief with only their
   assigned stance changed. Use the user's rubric if supplied. Otherwise,
   score correctness, evidence, constraint fit, and tradeoffs per criterion.
   Use 0 for missing or unsupported, 1 for partial, and 2 for fully supported.
   List mandatory acceptance criteria so a high score cannot override a failure.
2. **Dispatch independent competitors.** Use one Orca worker per competitor.
   Use the requested number, or two when unspecified. Assign distinct available
   agents or models and honor the user's assignments. For cross-provider
   comparisons, confirm the providers behind the contestants' models. Apply
   model overrides only when the user names the model, as directed by the
   bundled `orchestration` guide. Read-only competitors can share the
   workspace with an explicit instruction to avoid edits. Give each
   implementation its own Git worktree through `orchestration`, with the same
   starting revision and the same checks. Follow the bundled guide for Run
   setup, placement, starts, and parallel dispatch.
3. **Collect round results.** Use `orchestration` completion reports and its
   reading and recovery guidance. For a debate, collect every opening
   argument before forwarding anonymized arguments to the other participants
   through `orchestration` follow-up messaging. Each participant gets the same
   opportunity to rebut, cite evidence and revise a conclusion. Use the
   requested round count, or one rebuttal round after the opening. End a
   round when its workers have settled, then record any missing evidence
   before deciding whether the results are comparable.
4. **Judge blind.** Assign neutral labels and keep the identity map in the
   coordinator's records. Strip agent, provider and model names, author
   metadata, worker identifiers and identifying worktree paths from the
   submissions and supporting evidence. Preserve the arguments, diffs and
   check results. Start a separate read-only judge using a provider or model
   family distinct from every competitor and with no role in earlier rounds.
   Give the judge only the shared brief, rubric and anonymized materials, and
   direct it to judge from that packet alone.
   Use `orchestration` for the judge dispatch and decision gate. Require
   scores with evidence, any failed criteria, decisive disagreements, and a
   winner, tie or inconclusive result. Ask which parts can be combined when
   the evidence supports it. For implementations, compare the same checks
   on the same base revision. If blinding or an independent judge is
   unavailable, report the limit and ask before changing the judging method.
5. **Record and close.** Once the judgment is recorded, map labels back to
   competitors. Record the brief and rubric, participant and judge assignments,
   round outcomes, evidence and scores, final decision and its rationale,
   and unresolved risks in the Run's task reports and the user summary.
   Integrate selected changes locally only if the user requested an
   implementation, then repeat the relevant checks. Follow the bundled
   `orchestration` teardown and recovery guidance for this Run's workers.
   Keep worktrees containing unique work and any resources the user wants
   retained. Report anything still open or whose disposition is unverified.
