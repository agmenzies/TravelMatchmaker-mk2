# Cache layers — the five things between a user and Amadeus

A search result can be served from five different places. Every one of them stores a *shape*, and a
change to that shape without a change to the key means old entries deserialise into new code. That
failure appears after a cold start, days later, usually in production — which is why it is worth
knowing all five.

---

## The layers

| # | Layer | Where | Key | Lifetime |
|---|---|---|---|---|
| 1 | **Browser / client cache** | `client/src/lib/searchCache.ts` (LRU, max 100) + `persistent-storage.ts` | departure cities + dates + preferred time + hotel brands | 5 min |
| 2 | **TanStack Query cache** | `client/src/lib/queryClient.ts` | `queryKey` | `staleTime` 5 min, `gcTime` 10 min |
| 3 | **Server in-memory cache** | `server/amadeus-cache.ts` — six separate maps | per-map generated key | see below |
| 4 | **Database cache** | `origin_destination_cache`, `flight_cache`, `city_images` | origin + destination + date + environment | rows pruned at 7 days (`clearOldCacheEntries`) |
| 5 | **Service worker** | `client/public/sw.js` | request URL | until the SW updates |

### Layer 3 durations (`server/amadeus-cache.ts:68-73`)

```
FLIGHT_CACHE_DURATION         30 minutes
HOTEL_CACHE_DURATION           1 hour
LOCATION_CACHE_DURATION       24 hours
DESTINATION_CACHE_DURATION     1 hour
CITY_SEARCH_CACHE_DURATION     6 hours
MULTI_AIRPORT_CACHE_DURATION  12 hours
```

Expired entries are swept every 5 minutes by `startPeriodicCleanup()`, started in `server/index.ts`.

---

## The environment column is a safety boundary, not metadata

`origin_destination_cache` carries `environment` (`development` | `production`) and `dataSource`
(`amadeus_test` | `amadeus_prod`), and the schema comment says why:

> *CRITICAL: Environment separation ensures dev synthetic data never appears in production*

Every read and every write on that table filters by environment. A query that forgets it will serve
test-tier data — including data produced through the Edinburgh→Madrid fallback — to a production
user. That is a `data-authenticity` violation, not a caching bug
(`.claude/rules/data-authenticity.md`).

---

## When you change a stored shape

Adding a field to a cached result, renaming one, or changing a unit means **old cached entries are
now wrong**. Do one of these, and say which in the toon entry:

1. **Change the key** — add a version segment to the generated key (`v2:` prefix or equivalent).
   Old entries age out naturally. This is the preferred option: no coordination, no downtime
2. **Flush the layer** — acceptable for layer 3 (restart) and layer 4 (delete rows). Not available
   for layers 1, 2 and 5, which live in users' browsers
3. **Read defensively** — tolerate both shapes at the read site, with a comment saying when the
   tolerance can be removed

Never assume a deploy clears anything. Layer 1 and layer 5 survive deploys entirely.

---

## Checklist for any cache-touching change

- [ ] Which of the five layers stores this result?
- [ ] Did the stored shape change? If yes → key bumped, flushed, or read defensively
- [ ] Is the DB cache read filtered by `environment`?
- [ ] Is the cache read **before** the API call, and written **after** it?
- [ ] Is the TTL right for the volatility of the data? Prices move in minutes; airport metadata does
      not
- [ ] Does the service worker cache an `/api` response that must be live? Pricing and availability
      must never be SW-cached
- [ ] Does an invalidation on the client produce exactly one refetch wave?
      (`.claude/rules/query-invalidation.md`)

---

## Debugging a "stale data" report

In order — the layers are cheapest to rule out from the outside in:

```bash
# 5: service worker — hard reload / unregister in DevTools Application tab
# 1+2: client — check searchCache key and the TanStack devtools cache
# 4: database
curl -s localhost:5000/api/cache/database/stats | jq .
# 3: server memory — restart the dev server; if the staleness survives, it is layer 4
```

A staleness that survives a server restart is in the database or the browser. A staleness that
disappears on restart was layer 3.
