# Data authenticity

The product's claim is that these destinations are genuinely reachable by non-stop flight on that
date. Everything below protects that claim. A travel product that shows a flight which does not exist
has not got a bug — it has lost the reason anyone would use it.

---

## The rule

> **Production domains serve authentic API data only.** No synthetic fallback, no invented flights,
> no placeholder prices, no "example" availability. Where authentic data is unavailable, production
> returns an **empty result**, and the interface explains why.

Development may use fallbacks, and every fallback must be **visibly marked**.

`replit.md` records this as an existing decision — *"Production domains return empty results instead
of fallback data"* — so a finding that contradicts it is intended behaviour unless it argues against
the decision explicitly.

---

## Where synthetic data enters

Know the three doors, because each looks legitimate from inside the code:

1. **The working-airport fallback.** `getWorkingAirportAlternative()` maps Edinburgh, London and
   Paris onto MAD so dev searches return something. The result is real Amadeus data — *about the
   wrong city*. For authenticity purposes it is synthetic
2. **The test tier itself.** `test.amadeus.com` returns non-live, partial data. Correct-looking prices
   that are not real prices
3. **The cache.** `origin_destination_cache` rows carry `environment` and `dataSource` precisely so a
   dev-sourced row can never be served to production. A read that forgets the filter is a leak

---

## Marking, in development

- The dev-only footer in `client/src/App.tsx` states that asterisked results contain synthetic data
- Anything rendered from a fallback carries the marker the rest of the UI uses (red asterisk)
- The marker is not decoration. If you add a new surface that can show fallback data, it carries the
  marker or it does not ship

---

## Checklist for any change touching results, prices or availability

- [ ] Can this code path serve fallback or test-tier data to a production domain? Show why not
- [ ] Every `origin_destination_cache` read filters by `environment`
- [ ] Every write records the honest `dataSource` (`amadeus_test` / `amadeus_prod`)
- [ ] The empty-result path is implemented and explained in the UI — "no non-stop routes shared by
      all three airports on that date" beats "no results found"
- [ ] Prices are displayed with the currency they were quoted in, and converted only through
      `currency-service.ts` / `currency-validator.ts` — never by an inline factor
- [ ] Nothing invented fills a gap: not a duration, not a price, not an airline, not an arrival time
- [ ] Confidence bands, where used (`verified` / `probable` / `uncertain`), reflect actual API
      validation rather than an assumption

---

## Empty is a valid answer

The single most common way authenticity gets broken is a well-meaning fix for "the search returned
nothing". Before adding *any* fallback, establish which of these is happening:

| Cause | Right response |
|---|---|
| No non-stop route on that date | Show empty, explain it |
| Test-tier coverage gap | Show empty in dev, marked; irrelevant in production |
| Rate limit exhausted | Say so, retry, do not substitute data |
| Bug in normalisation or intersection | Fix the bug |

None of the four is fixed by inventing a destination.
