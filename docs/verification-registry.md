# Verification Registry

> Machine-queryable success criteria registry. Updated at the end of every session that changes
> observable behaviour.
>
> Agents: use `grep "^area: <slug>" docs/verification-registry.md` to find criteria for an area.
> Filter `status: untested-active` to find the coverage gaps.
>
> Rule: `.claude/rules/verification-logging.md`
>
> **This repo has no test runner.** Almost every entry here will be `untested-active`, with a manual
> `verifiedBy` command instead of a test file. That is the honest state, and this file is the
> ready-made backlog for the day a test runner arrives.
>
> Last VC ID: VC-0008 (tsc ratchet gate — added 2026-08-15)

---

## Format specification

Each entry is a level-3 heading followed by a YAML block and a bold criterion line:

```
### VC-0001 — <one-line title>

```yaml
id: VC-0001
date: YYYY-MM-DD
area: <slug>
instructionRef: <toon entry id>
status: active | untested-active | superseded | removed
supersededBy: ~              # or VC-XXXX when status is superseded
verifiedBy: "<the command or manual steps that check this>"
tier: ~                      # test | production — when Amadeus is involved
testFiles: []                # populate if a test runner is ever added
```

**Criterion:** <present-tense observable outcome>
```

**Status values**

- `active` — valid, and covered by an automated test
- `untested-active` — valid, no automated coverage; `verifiedBy` records the manual check
- `superseded` — overridden by a newer criterion; `supersededBy` points to its replacement
- `removed` — the behaviour no longer exists

---

## Area slugs

| Slug | Covers |
|---|---|
| `search-core` | The destination intersection: non-stop enforcement, IATA normalisation, smallest-list driver, departure-city exclusion |
| `search-pipelines` | authentic-search, multi-provider, streaming search, the inline `/api/search/*` handlers |
| `resolvers` | Airport and city resolution, metro codes, fuzzy matching, working-airport fallbacks |
| `amadeus` | Credentials and environment selection, rate limiting, retry, error shapes |
| `providers` | Kiwi, OpenFlights, provider parity |
| `caching` | The five cache layers, TTLs, keys, environment separation |
| `authenticity` | Production-vs-development data rules, synthetic marking, empty-result behaviour |
| `flights` | Flight offers, timetables, arrival-time ranking, booking hand-off |
| `hotels` | Hotel search, brands, filtering |
| `pricing` | Currency conversion, validation, display |
| `auth` | OAuth providers, sessions, guest users |
| `collaboration` | Shared plans, participants, voting, comments, share-code scoping |
| `itinerary` | Itinerary days and activities, confirmations |
| `expenses` | Trip expenses and settlements |
| `sharing` | Share links, shared-results pages, signed-out access |
| `schema` | Table shapes, constraints, indexes, push safety |
| `client-ui` | React surfaces, loading/error states, refetch behaviour |
| `pwa` | Manifest, service worker, install and offline behaviour |
| `ops` | Build, deployment, version reporting, health |

---

## Criteria

### VC-0001 — Destination lists are IATA-normalised before intersection

```yaml
id: VC-0001
date: 2026-08-15
area: search-core
instructionRef: 2
status: active
supersededBy: ~
verifiedBy: "npm test"
tier: ~
testFiles: [server/lib/destination-intersection.test.ts]
```

**Criterion:** Every destination code entering the intersection is trimmed, uppercased and validated
as exactly three A–Z letters; codes failing validation are dropped, and codes differing only by case
or whitespace de-duplicate to one entry per origin.

---

### VC-0002 — The smallest normalised set drives the intersection, with early exit

```yaml
id: VC-0002
date: 2026-08-15
area: search-core
instructionRef: 2
status: active
supersededBy: ~
verifiedBy: "npm test"
tier: ~
testFiles: [server/lib/destination-intersection.test.ts]
```

**Criterion:** `computeCommonDestinations` selects the smallest normalised set as the driver
regardless of the order origins are supplied in, and stops checking a candidate at the first set that
does not contain it.

---

### VC-0003 — Departure airports are excluded from the result set

```yaml
id: VC-0003
date: 2026-08-15
area: search-core
instructionRef: 2
status: active
supersededBy: ~
verifiedBy: "npm test"
tier: ~
testFiles: [server/lib/destination-intersection.test.ts]
```

**Criterion:** For a multi-origin search, no departure airport code appears in the returned
destination set, including when the origin was supplied in lower case or with surrounding whitespace.

**Known limitation — candidate defect, not settled behaviour:** exclusion is by exact code, so a
departure given as a metro code (`LON`, `PAR`, `NYC`) does not exclude that metro area's individual
airports (`LHR`, `CDG`, `JFK`). A user departing London can be offered Heathrow as a destination.
Tested and documented in `destination-intersection.test.ts`; needs a product decision before it is
fixed, since the fix requires a metro→airport mapping at the exclusion step.

---

### VC-0004 — Single-origin searches do not normalise or exclude

```yaml
id: VC-0004
date: 2026-08-15
area: search-core
instructionRef: 2
status: active
supersededBy: ~
verifiedBy: "npm test"
tier: ~
testFiles: [server/lib/destination-intersection.test.ts]
```

**Criterion:** A search with exactly one departure origin returns that origin's destination list
verbatim — unnormalised, and without excluding the departure airport itself.

**This documents current behaviour, it is not an endorsement.** The asymmetry with the multi-origin
path is a candidate defect: a single-origin search can return its own departure airport as a
destination, and can return unvalidated codes. It was preserved deliberately during the extraction so
the refactor changed no behaviour. Fixing it is a one-line change plus a test flip.

---

### VC-0005 — The service delegates to the tested module

```yaml
id: VC-0005
date: 2026-08-15
area: search-core
instructionRef: 2
status: untested-active
supersededBy: ~
verifiedBy: "grep -n 'computeCommonDestinations' server/authentic-search-service.ts — the private findCommonDestinations method must delegate, and must contain no second implementation of the algorithm"
tier: ~
testFiles: []
```

**Criterion:** `AuthenticSearchService.findCommonDestinations` computes nothing itself; it calls
`computeCommonDestinations` from `server/lib/destination-intersection.ts` and logs the returned
stats. A second implementation of the intersection anywhere in `server/` is a defect — the tested
module must be the live path.

**Note:** `server/optimized-set-intersection.ts` is a naive placeholder (`arrays.reduce` with
`includes`) that nothing imports. It is dead code and must not be revived as an alternative
implementation; delete it or point it at this module.

---

### VC-0006 — Share tokens are generated with a CSPRNG

```yaml
id: VC-0006
date: 2026-08-15
area: sharing
instructionRef: 3
status: active
supersededBy: ~
verifiedBy: "npm test"
tier: ~
testFiles: [server/lib/share-token.test.ts]
```

**Criterion:** Every share token minted for a collaborative itinerary comes from
`generateShareToken()` in `server/lib/share-token.ts`, which draws 16 bytes (128 bits) from
`crypto.randomBytes`, encodes them base64url, carries no timestamp, and fits the `varchar(50)`
`share_code` column. No share token is derived from `Math.random()`.

**Why this is load-bearing:** every route in `server/enhanced-routes.ts` is unauthenticated — the
file contains zero `requireAuth` — so possession of the token is the entire access control for
reading a trip and its participants, voting, and booking flights.

---

### VC-0007 — Share tokens minted before 2026-08-15 remain weak

```yaml
id: VC-0007
date: 2026-08-15
area: sharing
instructionRef: 3
status: untested-active
supersededBy: ~
verifiedBy: "SELECT count(*) FROM collaborative_travel_plans WHERE share_code ~ '^itinerary-[0-9]{13}-';"
tier: ~
testFiles: []
```

**Criterion:** Itineraries created before the generator was replaced still carry tokens of the form
`itinerary-<Date.now()>-<6 base36 chars>` — roughly 31 bits from a non-cryptographic PRNG behind a
guessable timestamp. Those links keep working (lookup is by exact string), and they stay weak.

**Open decision, not settled behaviour.** Options, in order of cost: leave them (they expire with the
trip), rotate them on next access, or force-rotate and invalidate the old links. Nobody has decided.
The count above tells you how much is at stake before anyone spends effort on it.

---

### VC-0008 — A new type error cannot reach main unnoticed

```yaml
id: VC-0008
date: 2026-08-15
area: ops
instructionRef: 3
status: active
supersededBy: ~
verifiedBy: "npm run check:ratchet"
tier: ~
testFiles: [scripts/tsc-ratchet.sh]
```

**Criterion:** `npm run check:ratchet` exits non-zero when any file's tsc error count exceeds its
entry in the committed `.tsc-baseline`, naming the file and printing the errors — including when the
repository total is unchanged because errors were fixed elsewhere, and including when the file
already had errors.

**Validated with four controls on 2026-08-15:** clean tree passes (exit 0); a new error in a clean
file fails (exit 1, `share-token.ts: 0 -> 1`); an extra error in an already-dirty file fails
(`currency-service.ts: 2 -> 3`); restoring the tree passes again.
