# The Gate Ladder — where a fix is allowed to close

Every defect fixed and every decision settled must be *enforced* somewhere. This rule says where.

The pattern that most reliably prevents recurrence is not the code change — it is the gate that ships
with it.

---

## The ladder, as it actually stands in this repo

Pick the **highest rung achievable** for the change in hand.

| Rung | Mechanism | Available here | Cost |
|---|---|---|---|
| **1** | **Impossible by construction** — types, discriminated unions, branded types, NOT NULL + default | ✅ `strict: true` — **the strongest tool available** | design effort, once |
| **2** | **Fails at build** — a check needing no DB, no environment, no API quota | ✅ `npm run build`, and `npm run check:ratchet` (per-file tsc regression gate against `.tsc-baseline`) | seconds |
| **3** | **Fails at lint** | ❌ **no ESLint config exists** | — |
| **4** | **Fails at runtime in dev** — a detector only real execution can see | ✅ underused; a startup assertion or dev-only warning is cheap | dev-mode only |
| **5** | **Automated test** | ⚠️ **Vitest exists** (added 2026-08-15) but covers only `server/lib/destination-intersection.ts` | test-writing time |
| **6** | **Registry criterion** — a `VC-XXXX` in `docs/verification-registry.md` | ✅ | a paragraph |
| **7** | **Prose** — a CLAUDE.md trap row, an agent checklist line | ✅ and worth what it costs | free |

One rung is missing outright (3) and one is partial (5). That is why most of the trap table is still
`[rung 7 — ungated]`.

**A red gate is worse than no gate**, because it reads as a gate. `npm run check` carries 308
pre-existing errors, so "the type check passes" is never true and nobody can tell a new error from an
old one. The fix was not a 308-error burndown but a **ratchet**: `scripts/tsc-ratchet.sh` compares
per-file counts against the committed `.tsc-baseline` and exits non-zero when any file gains an
error.

Per-file matters. A total-only check passes when you fix three errors in one file and introduce three
in another — validated during the ratchet's own negative-control run, where an extra error in an
already-dirty file (`currency-service.ts`, 2 → 3) failed the gate while the total moved by one.

The baseline is a ceiling, not a target: `npm run check:ratchet -- --update`, committed alongside the
change that earned it.

---

## The rule

> **No fix closes at rung 6 or 7 without a written reason why a higher rung was not achievable.**

The reason goes in the `instruction-history.toon` entry, in one line:

```
gate: rung 1 — nonStop is a literal `true` in the params type; dropping it no longer compiles
gate: rung 4 — dev-only assertion that no result contains one of its own departure cities
gate: rung 7 — judgement about copy tone; no mechanical signal exists
```

**"There is no lint rule / the test runner does not cover this yet" is not, on its own, an acceptable
reason.** The absence is the backlog, not the excuse. A test runner now exists — if the defect is in
logic that can be made pure, adding a test to it is a rung-5 close, not a rung-7 one. The real
question is whether the missing coverage is worth writing for this defect class, and if it is, the
answer is `gate-engineer`, not rung 7.

Acceptable reasons for stopping at 6/7:

- The correct behaviour is a **judgement**, not a predicate (tone, layout, wording, ranking taste)
- The defect is a **one-off environmental** event that cannot recur (a rotated key, a manual action)
- A detector is possible but would need the real external API, so it cannot be a build gate — say
  so, and put it at rung 4 instead if dev execution can see it
- The gate is worth building but is **queued** — name the queue entry and hold it

Not acceptable: "it is obvious", "the checklist covers it", "we'll remember".

### The evidence that prose does not enforce

The project this ladder comes from measured it directly. A **mandatory** version-check rule was added
to its CLAUDE.md on 2026-04-12. Eight triage sessions between 2026-04-14 and 2026-07-25 then
investigated defects that did not exist in the current code — every one of them *after* the rule was
written, and every one of them preventable by it. The pattern stopped only when the check became the
**first executable step of a procedure** rather than a paragraph someone was expected to have read.

Same lesson from its lint layer: a trap row describing an exact defect had existed for three days
while the defect sat in the codebase; the rule that replaced the row found a live instance within a
minute of being wired in.

Rung 7 is not a gate. It is a note that a gate is missing.

---

## Reach for rung 1 first, here more than anywhere

With no lint and no tests, the type system is doing the work of three layers. Several current traps
are type-shaped and could be made impossible rather than remembered:

| Trap today | Rung-1 shape |
|---|---|
| `nonStop=true` can be dropped from a search call | A `DestinationSearchParams` type with `nonStop: true` as a literal |
| Un-normalised IATA codes reach the intersection | A branded `IataCode` type produced only by the normaliser |
| A new provider is added without a branch in every pipeline | A discriminated union over providers, exhaustively switched |
| A cache write and a cache read disagree on shape | One exported type used by both, defined next to the key generator |

Rung 4 is the other underused option: the server already boots with logging, so a startup assertion
("every `/api` route registered before the catch-all") or a dev-only warning ("result set contains a
departure city") costs a few lines and fires on the real path.

---

## Precision beats coverage

A gate that produces false positives gets ignored, and the real signal goes with it.

- **Precise → hard fail.** It blocks
- **Heuristic → warning,** with the count held visibly and a stated promotion condition. Ratchet it
  down; promote to hard fail at zero
- **Cannot be made precise statically → push it to rung 4,** where the real execution can answer the
  question. Do not force a noisy static check

---

## Every trap row names its rung

The CLAUDE.md "Known traps" table is a rung-7 mechanism. Each row states its rung:

- With a real gate, the row collapses to a pointer: **`[rung 2 — npm run check]`**. The narrative
  stays; the enforcement moves
- With no gate, it carries **`[rung 7 — ungated]`**, marking it a `gate-engineer` candidate

A trap table where most rows are ungated is a backlog, not a safety net. That is the current state
here, honestly labelled.

---

## Promotion is somebody's job

`gate-engineer` owns rungs 1, 2 and 4, and owns the decision about whether to build rungs 3 and 5.
When an ungated trap row is cited during a task — meaning someone nearly hit it again — that row
becomes a promotion candidate, and the citation is the evidence it is worth the effort.
