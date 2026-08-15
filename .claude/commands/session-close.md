---
description: Run the closing half of the session protocol — Definition of Done, gate decision, verification criteria, instruction-history entry.
---

Close out the current session properly. Do not skip steps because the change was small.

## 1 — Establish what actually changed

```bash
git status --short
git diff --stat
```

The Definition of Done blocks are derived from this diff, not from what the task was about.
Blocks are defined in `.claude/agents/orchestrator.md`.

## 2 — Run the gate

```bash
npm test
npm run check:ratchet
```

Both must pass. `check:ratchet` fails per-file against `.tsc-baseline`; raw `npm run check` has 308
pre-existing errors and proves nothing on its own. If the diff touched the build, `.replit`, or
dependencies, also run `npm run build`.

## 3 — Apply the Definition of Done blocks the diff touches

Always: type check clean · real-system evidence stated · toon entry · VC entry (or exemption).
Then only the blocks the diff touches — dba, api, integration, frontend, ops, documentation.

State which blocks you applied and which you skipped.

## 4 — Confirm the evidence, not the intention

For each behavioural change, state the command you ran and what it returned — and which Amadeus tier
you ran it against, if relevant. `.claude/rules/evidence-standard.md`.

If a guard was added, state the negative control: what you saw fail without it.

If nothing was actually executed, say so plainly rather than implying verification.

## 5 — Decide the Gate Ladder rung

For every defect fixed, pick the highest achievable rung and write the one-line `gate:` statement.
Rung 6 or 7 needs a written reason, and "there is no lint or test layer" is not one on its own —
if the missing layer is worth building, name it as a `gate-engineer` candidate instead.
`.claude/rules/gate-ladder.md`.

## 6 — Write the verification criteria

Run the conflict check, then append `VC-XXXX` entries to `docs/verification-registry.md` using
`Edit`, never `Write`. `.claude/rules/verification-logging.md`.

## 7 — Append the instruction-history entry

Append to `instruction-history.toon` using `Edit`, in the format in
`.claude/rules/instruction-history.md`, including `evidence:`, `gate:` and `verificationRef:`, plus
any FALSE START / VALIDATION MISS / TRAP RECORDED worth keeping. Update the header count.

## 8 — Update the architecture doc if the architecture moved

`replit.md` — new page, route, search pipeline, cache layer, provider integration, or environment
variable.

## 9 — Report

Finish with a short summary: what changed, what was verified and how, what was left undone and why,
and any promotion candidates handed to `gate-engineer`.
