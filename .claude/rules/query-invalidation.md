---
paths:
  - "client/src/**"
---

# Query invalidation — one action, one refetch wave

> **One user action must produce exactly one refetch wave** — a batched set of invalidations landing
> in one render cycle. A second wave is always a defect.

On this product the cost is unusually direct: a refetch of a search query is not a cheap round trip,
it is a re-entry into the search pipeline, which may mean cache lookups, external API calls against a
**2-request-per-minute** window in dev, and a spinner the user watches for thirty seconds. A
duplicated wave is a duplicated bill and a doubled wait.

---

## The six mechanisms

Only the first two are visible in a diff. The rest need the network tab.

1. **Unbatched sequential invalidations** — several `invalidateQueries` calls in sequence, each
   triggering its own render cycle. Batch them: one `invalidateQueries` with a predicate, or the
   calls grouped so they land together
2. **`refetch()` chasing `invalidateQueries`** — `invalidateQueries` already schedules a background
   refetch. Calling `refetch()` after it fetches twice
3. **Duplicate mounted observers** — two components subscribed to the same key, both mounted. One
   invalidation, two fetches. Common when a page and a child both call the same hook
4. **Component remounts from inline route components** — `<Route component={() => <X/>} />` and
   `<Route component={lazy(() => import(...))} />` create a **new component identity on every
   render**, so the subtree remounts and every query in it refetches. `client/src/App.tsx` currently
   does this on `/my-trips` (line 63) and defines the other lazy routes correctly, at module scope —
   copy the correct pattern, not the inline one
5. **A queryFn issuing two HTTP requests** — usually a helper that fetches then fetches again for a
   detail, inside one queryFn
6. **A predicate or prefix sweep that is too broad** — `invalidateQueries({ queryKey: ['/api'] })`
   invalidates everything, including the expensive search results the user is looking at

---

## Detection

There is no runtime guard in this repo. The check is manual and takes a minute:

1. Open the page, open DevTools → Network, filter to `/api`
2. Perform the action once
3. Count the requests. One wave = the requests all start together and each URL appears once
4. A second cluster arriving 50–500ms later is a second wave. Find which of the six caused it

Do this on any diff that adds a mutation or an invalidation. State in the review notes that you did
it, and what you counted.

---

## Rules for new query code

- **Keys**: list and detail queries use distinct top-level key strings, so invalidating one does not
  sweep the other. The default `queryFn` in `client/src/lib/queryClient.ts` joins the key with `/` to
  form the URL — so key structure and URL structure are coupled here. Changing a key changes a
  request
- **`enabled: !!user`** on every query over auth-gated data. Without it the query fires pre-auth,
  takes a 401, and caches `null`
- **Guard with `== null`**, not `=== undefined` — a 401 under `getQueryFn({on401: 'returnNull'})`
  caches an explicit `null`
- **Prefer `setQueryData`** over invalidation when the mutation response already contains the updated
  object. No refetch at all beats one refetch
- **Never invalidate a search-result query** as a side effect of an unrelated mutation. Voting on a
  destination must not re-run the search
- Respect the shared defaults (`staleTime` 5 min, `gcTime` 10 min, `refetchOnWindowFocus: false`,
  `retry: false`). If a query needs different behaviour, set it on that query and say why

---

## Gate status

`[rung 7 — ungated]`. Two promotions worth building (`gate-engineer`):

- A dev-only wrapper that logs `[RefetchGuard]` when the same query key fetches twice within one
  animation frame (rung 4)
- A check for `component={() =>` and `component={lazy(` inside `<Route>` — a precise syntactic
  pattern with an obvious correct form, so it is a genuine rung-2 candidate even without ESLint
