# Provider and pipeline parity

Search is delivered through several pipelines that were built at different times and never
consolidated. A behaviour change to one is a change to all of them unless the task explicitly scopes
otherwise — otherwise the app answers the same question differently depending on which entry point
the user hit.

---

## The sibling map

| Concern | Implementations |
|---|---|
| **Destination search** | `authentic-search-service.ts`, `multi-provider-search-service.ts`, `routes/stream-search-routes.ts`, the inline `/api/search/destinations` handler in `routes.ts` |
| **Flight data** | `flight-service.ts`, `flight-data-service.ts`, `flight-api-integration.ts`, `flight-timetable-service.ts`, `kiwi-service.ts` |
| **Airport / city resolution** | `unified-airport-service.ts`, `universal-airport-resolver.ts`, `api-constrained-resolver.ts`, `airport-service.ts`, `metro-normalizer.ts`, `airport-code-mapping.ts` |
| **Providers** | Amadeus (primary), Kiwi, OpenFlights (route/airport reference data) |
| **Result caching** | `amadeus-cache.ts` (memory), `origin-destination-cache.ts` (DB) |
| **Client entry points** | `search-form.tsx`, the shared-results pages, the streaming search stepper |

Consolidation is the stated target. **Adding a fifth resolver or a fifth search service is not
allowed without an explicit decision recorded in the toon entry.**

---

## Checklist before editing any pipeline-specific code

1. **Identify the siblings**
   ```bash
   grep -rn "nonStop" server/ --include="*.ts" -l          # every destination-search path
   grep -rln "resolveAirport\|resolveCity\|toIata" server/ --include="*.ts"
   ```
2. **Establish which one is live for the path you care about.** Several of these are partly or wholly
   orphaned. Grep for importers before assuming
3. **Scope explicitly.** If the change belongs in one pipeline only, say so in the plan and in the
   report
4. **Apply symmetrically** when not explicitly scoped — especially for the four search invariants
   (`nonStop`, IATA normalisation, smallest-list intersection, departure-city exclusion). A search
   that drops one invariant in one pipeline produces results that are wrong in a way users will
   notice before we do
5. **Verify each path you claim to have fixed.** One `curl` per entry point, not one for the family
6. **Flag divergence.** If parity is impossible, add a `// PARITY-NOTE:` explaining why, and record
   it in `instruction-history.toon`

---

## Where parity breaks in practice

- A fix applied to `authentic-search-service.ts` but not to the streaming path, so results differ
  between the instant search and the progressive one
- A resolver improvement in one of four resolvers, leaving the other three with the old mapping —
  the same city name then resolves to different airports depending on the caller
- A new field added to the result shape in one pipeline, so the client renders it on some searches
  and not others
- A provider added to `multi-provider-search-service.ts` without a corresponding branch anywhere else

---

## The rung-1 fix

Every item above is a symptom of the same thing: the pipelines share no type. A discriminated union
over providers plus a single exported `DestinationSearchResult` type used by every pipeline turns
"someone forgot the other three" into a compile error. That is the `gate-engineer` promotion for this
rule, and it is worth more than any checklist here.
