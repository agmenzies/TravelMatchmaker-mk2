# Verification logging — success criteria registry

At the end of every task that changes observable behaviour, record what must be true for the change
to be correct. These are success criteria, not test steps.

Automated coverage here reaches one module, so `docs/verification-registry.md` is still doing most of
the job a test suite would do: it is the written statement of what the software is supposed to do, in
checkable form. It is also the backlog — every `untested-active` entry is a test waiting to be
written, and Vitest now exists to write it in (`npm test`).

---

## When this rule applies

ANY of the following:

- Adds, changes or removes an API route or its response shape
- Modifies the schema, a query, or a cached shape
- Changes behaviour in a search pipeline, resolver, or cache layer
- Changes what data reaches a shared surface (share codes, itineraries, plans)
- Changes user-visible behaviour in a React component or hook

Does NOT apply to:

- Documentation-only changes
- `instruction-history.toon` entries
- Tailwind/CSS adjustments with no behaviour change
- Renames and refactors with identical runtime behaviour
- Dependency bumps that do not change API surface

---

## Step 1 — Conflict check (before writing new criteria)

```bash
grep -A 15 "^area: <your-area>" docs/verification-registry.md
grep -n "area:\|status:\|Criterion:" docs/verification-registry.md | grep -i "<keyword>"
```

| Finding | Action |
|---|---|
| Still true after your change | Leave `status: active` — do nothing |
| Your change replaces this behaviour | Set `status: superseded`, add `supersededBy: VC-XXXX` |
| Behaviour entirely removed | Set `status: removed` |
| Additive alongside existing | Leave existing `active`, append new entry |

**Never add a new `active` criterion that contradicts an existing `active` criterion in the same area
without marking the old one `superseded`.**

---

## Step 2 — Write the criteria

One entry per distinct testable behaviour. A bug fix with two independent observable outcomes → two
entries. A new endpoint with a happy path, an invalid-input path and an empty-result path → three.

Write in the present tense, and be specific about the route, component, service or table.

**Good:** "POST /api/search/destinations excludes every submitted departure city from the returned
destination list, including when a departure is given as a metro code."

**Bad:** "Search works correctly."

For this codebase specifically, the criteria worth writing are usually the four search invariants,
the empty-vs-error distinction, and share-code scoping — those are the behaviours nothing else
enforces.

---

## Step 3 — Record how it is verified

If the behaviour is pure logic, **write a Vitest case and set `status: active`** — that is the only
form of verification that re-runs itself. Otherwise `testFiles` stays empty, `status` is
`untested-active`, and you record the manual verification, which is what a future session will
repeat:

```yaml
verifiedBy: "curl -s 'localhost:5000/api/search/destinations' -d '{...}' | jq '.destinations[].iata'"
tier: test          # which Amadeus tier, where relevant
status: untested-active
```

`untested-active` is not a failure state. It is an honest label, and it is the queue.

---

## Step 4 — Update the toon entry

```yaml
verificationRef: [VC-0042, VC-0043]
```

IDs only — do not copy criterion text into the toon. Omit the field entirely if the task is exempt.

---

## Enforcement

`qa-reviewer` checks on every functional change:

- At least one `VC-XXXX` exists for the area(s) changed
- No new `active` criterion contradicts an existing `active` one in the same area
- The toon entry includes `verificationRef`, or the task is confirmed exempt
