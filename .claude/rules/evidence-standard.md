# Evidence standard — what counts as knowing

This rule exists because **this repo's automated coverage is one module deep.** Vitest arrived on
2026-08-15 and covers `server/lib/destination-intersection.ts`; `npm run check` carries 308
pre-existing errors and so blocks nothing on its own. Everywhere else, a wrong belief ships unless
somebody runs it. Everything below is the substitute.

Where a behaviour *can* be made pure and tested, testing it beats every technique below — a test is
the only evidence that re-runs itself. Prefer extracting the logic and covering it, as the
intersection module was, over documenting a manual check that will be performed once.

---

## 1. Run it against the real system before claiming a root cause

Reading the code is a hypothesis. Running it is evidence.

The minimum for each layer:

```bash
# a route
curl -s localhost:5000/api/<path> | head -c 300

# a DB change
npm run check && <exercise the endpoint that reads it>

# an external API path
<one real call against the TEST tier, quota permitting>

# a frontend change
open the page, do the action, watch the network tab and the console
```

**Standard:** any new route, any new query, any new external call is executed once against the real
thing before it ships. One run is enough. Zero is not.

---

## 2. Ship a negative control

Showing the safe version passing proves nothing about whether the hazard was real. Show the unsafe
version failing.

If you add a guard — a null check, a rate-limit wait, a departure-city exclusion — demonstrate the
version *without* the guard producing the bad output, and state both results. A fix that has only
ever been observed working is a fix that might be doing nothing.

---

## 3. Confirm the code you fixed is code that runs

This codebase has a large amount of dead code, and it is not marked as dead.

- Five of the six modules in `server/routes/` are commented out of both `server/index.ts` and
  `server/routes.ts`. Only `stream-search-routes.ts` is loaded, via a dynamic import
- `server/index.ts:259` mounts `bookingRouter` *after* the Vite/static catch-all — that registration
  never receives a request. The live one is in `routes.ts`
- Airport resolution exists in four services; search in four more. Editing the wrong one produces a
  perfect, verified, irrelevant fix

```bash
grep -rn "<file-basename>" server/ client/ --include="*.ts" --include="*.tsx" -l
```

**Standard:** every server-side finding and every server-side fix states the grep that proves the
file is on the live path.

---

## 4. Silence is not evidence

Before concluding anything from an empty result, an empty log, or a clean run, confirm that source
**could have spoken**.

The specific trap in this product: **an empty destination list is a normal, correct output.** It
happens when

- the airports genuinely share no non-stop route on that date (seasonal and day-of-week dependent),
- the Amadeus **test tier** has no data for those airports (CDG/LHR/ORY have none; MAD/AMS/FRA do),
- the rate-limit window is exhausted and calls were skipped, or
- the intersection ran correctly and the answer is zero.

Four different causes, one indistinguishable output. Before filing "search returns nothing" as a
defect, say which of the four you ruled out and how.

The same applies to the server logs: `server/index.ts` deliberately swallows `unhandledRejection`
and `uncaughtException` for database errors. **A process that is still up is not a process that is
healthy.** Read the log lines; do not infer from survival.

---

## 5. Test tier is not production, in either direction

Different credentials, different hostname, different rate limit (2/min vs 80/min), different airport
coverage. A reproduction on one tier says nothing certain about the other. State which tier you ran
on, every time.

---

## 6. Verify the deployed version before triaging a deployed environment

```bash
git rev-parse --short HEAD
curl -s https://<host>/api/version | jq .
```

A mismatch stops triage. The service worker (`client/public/sw.js`) caches the bundle, so a user can
run old client code against a new server indefinitely — a hard reload is part of reproducing any
frontend report.

---

## 7. Check whether the question is already settled

Before spending anything on a reported defect:

```bash
grep -n "<keyword>" instruction-history.toon           # tried before? did it fail?
grep -A 15 "^area: <area>" docs/verification-registry.md
grep -n "<keyword>" replit.md                          # deliberate design decision?
```

`replit.md` records decisions like "production domains return empty results instead of fallback
data". A finding that contradicts a recorded decision is **intended behaviour** unless it argues
explicitly against that decision.

---

## 8. Record the false start

The reverted hypothesis is the part that cannot be re-derived from the diff. It goes in the toon
entry, explicitly labelled:

- `FALSE START, REVERTED: <hypothesis> — <why it was wrong> — <commit reverted in>`
- `VALIDATION MISS: <what the check failed to catch> — <what it does now>`
- `TRAP RECORDED: <command or step that looks right and is not>`

---

## 9. Report what happened, not what was intended

If a claim in a commit message, a report, or `replit.md` turns out to be wrong, correct it in place
and say so. `replit.md` contains performance claims and completion claims from past sessions; they
are records of what was believed at the time, not standing guarantees. Re-measure before repeating
one.

---

## Applying this in review

`verifier` enforces items 1–5 on any finding before it reaches the user. `qa-reviewer` enforces 6–9
at merge. A finding that rests only on a reading of the code, on silence, or on the wrong tier is
returned as **unproven**, not as a defect.
