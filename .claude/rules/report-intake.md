# Report intake — what to do before investigating anything reported

This rule covers **any defect or finding that did not originate in the current session**: a bug you
hit in the browser, a screenshot, a report forwarded from someone else, or a finding carried over
from an earlier session.

It is adopted from the Nestsen project, where the pattern was measured: **eight triage sessions
between 2026-04-14 and 2026-07-25 investigated defects that did not exist in the current code**,
because the observation had been made against an older deployed bundle. Every one of those happened
*after* a mandatory version-check rule was already written down.

> Reading a rule did not prevent it. Running these four steps does.

That is the Gate Ladder argument applied to the workflow instead of the code, and it is why this is
an ordered procedure rather than a paragraph of advice.

---

## Why this repo is unusually exposed

Three separate layers can serve stale code or stale data to a reporter here:

- **The service worker** (`client/public/sw.js`) caches the client bundle aggressively. A user can
  run a build from days ago against a current server, indefinitely, without noticing
- **Five cache layers** sit between the user and Amadeus (`.claude/rules/cache-layers.md`). A wrong
  result can be a correctly-fixed pipeline serving a pre-fix cached entry
- **The Amadeus test tier** has different data, different coverage and a 2/min rate limit. A dev
  reproduction is not evidence about production, and the reverse

So "I saw it happen" establishes less here than it would elsewhere. That is not a reason to doubt the
reporter — it is a reason to establish *what they saw it happen against*.

---

## The four steps, in order, before any investigation

### 1. Provenance — what code was this observed against?

```bash
git rev-parse --short HEAD
curl -s https://<host>/api/version | jq .      # deployed version
```

**If it does not match: STOP.** Report the mismatch, say what changed since, and ask whether to
re-observe against the current build or deliberately investigate the old code.

For a browser-side report, the bundle matters as much as the server: ask for a hard reload (or
DevTools → Application → unregister the service worker) and whether the symptom survives it.

If the report has no provenance at all — a screenshot, a verbal report, "it was doing this
yesterday" — say so explicitly and ask when it was observed. **"Unknown provenance" is a finding
about the report, not a reason to skip the step.**

### 2. Already settled?

```bash
grep -n "<keyword>" instruction-history.toon            # tried before? did it fail? was it declined?
grep -A 15 "^area: <area>" docs/verification-registry.md # is there an active criterion?
grep -n "<keyword>" replit.md                            # was it built this way deliberately?
```

The verification registry and `replit.md`'s recorded decisions **outrank any report**. Two live
examples in this repo: production domains returning empty rather than fallback data
(`.claude/rules/data-authenticity.md`), and the single-origin path not excluding its own departure
airport (VC-0004) — both are documented current behaviour, and a report calling either a bug is
`SETTLED` until it argues against the decision.

Check `residual:` lines in the toon too. A recurrence that was predicted when a fix was declined is
not a new defect.

### 3. Read the code before reproducing

Cheaper than reproduction, and it frequently ends the investigation. Include the live-path check —
this codebase has a lot of dead code that looks live:

```bash
grep -rn "<file-basename>" server/ client/ --include="*.ts" --include="*.tsx" -l
```

If the code plainly cannot produce the reported behaviour, that is itself the finding — go back to
step 1, because it usually means the observation was made against different code.

### 4. Separate the symptom from the diagnosis

**A report contains two things and they carry different evidential weight:**

| Part | Treat as |
|---|---|
| **Symptom** — what was observed: a 500, an empty result list, a wrong price | Evidence. Take it seriously |
| **Diagnosis** — the stated cause: "the intersection is broken", "the cache is stale" | A hypothesis. Nothing more |

Strip the diagnosis and re-derive it. The most common wrong diagnosis in this product is **"the
search is broken" for an empty result set** — which has four indistinguishable causes (no shared
non-stop route on that date, test-tier coverage gap, rate-limit exhaustion, or a genuine bug) and is
a correct answer in three of them. See `.claude/rules/evidence-standard.md` §4.

When the diagnosis will drive the fix, hand it to `verifier` before acting.

---

## Paste template

Anything you cannot fill in is fine — "unknown" is a useful answer and says which step to run
properly.

```
REPORT
  observed on   : production | replit deploy | local | unknown
  observed at   : <date/time, or "just now">
  version       : <from /api/version, or "unknown">
  hard reloaded : yes / no / unknown          (service worker caches the bundle)
  source        : me | someone else | earlier session
  symptom       : <what you saw — the literal observation>
  their diagnosis (if any): <treated as a hypothesis, not as fact>
  reproducible  : yes / no / unknown
```

---

## Outcomes — state one before touching any code

| Outcome | Meaning |
|---|---|
| `LIVE` | Reproduced against current code. Proceed to triage |
| `STALE` | Already fixed; the report predates the fix. Name the fixing commit. No work needed |
| `SETTLED` | The registry, `replit.md` or a documented limitation says this is intended. No work needed |
| `UNVERIFIABLE` | Cannot establish what code was observed. Ask before spending anything further |
| `ALTERED` | Symptom real, stated diagnosis wrong. State the corrected finding |

`STALE` and `SETTLED` are worth as much as fixes — they are the outcomes that would otherwise have
cost a full triage cycle, and in this repo they would additionally have cost Amadeus quota.
