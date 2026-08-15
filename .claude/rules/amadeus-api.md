---
paths:
  - "server/**"
---

# Amadeus API discipline

Amadeus is the primary source of flight and hotel data, and the largest recurring cost in the
product. This rule governs every call.

---

## Environments and credentials

`server/amadeus-config.ts` (`AmadeusConfig`, a singleton) resolves credentials in this order:

1. `AMADEUS_ENV=production` → `AMADEUS_PROD_CLIENT_ID` / `_SECRET`, hostname `production`
2. `AMADEUS_ENV=test` → `AMADEUS_TEST_CLIENT_ID` / `_SECRET`, hostname `test`
3. **Unset** → falls back to sniffing `REPLIT_DOMAIN` for `highflyve.com`

**Always set `AMADEUS_ENV` explicitly.** The domain fallback exists for backward compatibility and is
exactly the kind of implicit behaviour that produces "it worked locally" incidents. Both branches
also fall back through a chain of generic `AMADEUS_CLIENT_ID` / `_SECRET` variables, so a partially
configured environment can silently authenticate against the wrong tier rather than failing.

Never construct an Amadeus client with hardcoded credentials or a hardcoded hostname. Go through
`AmadeusConfig.getInstance()`.

| | Test | Production |
|---|---|---|
| Hostname | `test.amadeus.com` | `api.amadeus.com` |
| Rate limit | **2 requests/minute** (`amadeus-service.ts:41`) | 80 requests/minute |
| Airport coverage | Sparse | Full |
| Data | Non-live, partial | Live |

---

## The rate limit is process-wide

```
server/amadeus-service.ts:41   maxRequestsPerMinute: production ? 80 : 2
```

The counter is a single module-level window shared by every caller in the process. Consequences:

- **Never fan out parallel agents that each call Amadeus.** They 429 each other, and the failure
  looks like "the API is down"
- A parallel search over N origins costs N calls against that window. Staggering exists in the
  pipeline for this reason — do not remove it
- Two developers hitting the same dev instance share the window
- A 429 under load is quota, not a defect

Every design that adds a call states its cost: **calls per user action, and what the cached path
costs instead.**

---

## Cache before API, always

The order on the destination-search path is:

```
DB cache (origin_destination_cache, by origin + date + environment)
  → in-memory cache (amadeus-cache.ts)
    → Amadeus API
      → write back to both
```

`replit.md` records the measured effect: 11.2s → 3.1s on a cached search. Skipping the cache check
is not a performance question, it is a quota question. Details in `.claude/rules/cache-layers.md`.

---

## Test-tier coverage is not a bug

`server/amadeus-working-airports.ts` lists the airports known to return test data:

```
MAD BCN BOM DEL NYC JFK LGA LAX SYD LON AMS FRA DXB
```

CDG, LHR and ORY return nothing on the test tier. `getWorkingAirportAlternative()` maps common
cities onto working codes (Edinburgh, London and Paris all fall back to MAD) so dev searches produce
results at all.

Two rules follow:

1. **An empty dev result is coverage, not a defect,** until you have checked the airport against this
   list. Do not triage it as a search bug first
2. **A dev result produced through a fallback is synthetic for authenticity purposes** — it is data
   about Madrid presented for a search about Edinburgh. It must be marked, and it must never reach a
   production path. See `.claude/rules/data-authenticity.md`

---

## The four search invariants

Any code path that produces destinations preserves all four:

1. **`nonStop=true`** on every destination-search call — the product promise is same-day non-stop
2. **IATA normalisation** — uppercase, 3-letter validation, dedupe per origin — before intersection
3. **Smallest list drives** the hash-set intersection, early exit on first membership miss
4. **Departure cities excluded** from the final result set

None of these is enforced by a mechanism today. All four are `gate-engineer` rung-1 candidates.

---

## Errors and retries

`server/amadeus-retry.ts` handles transient failures with backoff. Distinguish, in any report:

| Shape | Meaning |
|---|---|
| 429 | Quota. Not a defect. Wait or use cache |
| 401 / 403 | Credentials — usually the wrong tier for the hostname |
| Empty `data` array | Valid answer: no routes, or no coverage on this tier |
| Network / timeout | Retry territory |

An empty array is the single most misread response in this codebase. It is an answer, not an error.

---

## Before you spend quota

Ask, in order:

1. Can the DB cache answer this?
2. Can the in-memory cache answer this?
3. Can a fixture or a recorded response answer this?
4. Can the test tier answer this?
5. Only then: is production quota justified, and how many calls?

`verifier` and `qa-reviewer` will ask the same questions about anything you ran.
