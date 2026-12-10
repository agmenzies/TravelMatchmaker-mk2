# CLAUDE.md — highFlyve / TravelMatch

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> Read this file first. It is the session index — concise by design.
> Full agent definitions and rules live in `.claude/agents/` and `.claude/rules/`.
> Load them on demand. Do not load everything upfront.

---

## What this product is

Friends in different cities each pick a departure airport. The app finds destinations reachable by
**direct flight on the same day from every departure point**, ranks them by how close the arrival
times are, and lets the group vote, build an itinerary, and book.

Every feature decision serves that loop: *invite → pick airports → see ranked common destinations →
vote → book*. A feature that does not serve it needs a reason.

---

## Dev commands

```bash
npm run dev        # tsx server/index.ts — Express API + Vite middleware, ONE port (5000)
npm run build      # vite build (client → dist/public) + esbuild server → dist/index.js
npm start          # Run the production build (NODE_ENV=production)
npm test           # vitest run — unit tests, no DB, no network, no API quota (~0.2s)
npm run test:watch # vitest in watch mode
npm run check:ratchet  # tsc + per-file regression gate — THIS is the type gate. Exits 1 on any new error
npm run check      # raw tsc --noEmit — 308 pre-existing errors; use the ratchet instead
npm run db:push    # drizzle-kit push — pushes shared/schema.ts straight to Neon
```

**Port**: the API and the client are served from the **same** port (`PORT`, default 5000). There is
no separate frontend dev server — Vite runs as Express middleware (`server/vite.ts`). Host is
`localhost` in development, `0.0.0.0` otherwise.

**Path aliases**: `@/*` → `client/src/`, `@shared/*` → `shared/`, `@assets/*` → `attached_assets/`
(Vite only).

### The state of the gates — read this before trusting either one

**`npm test` — Vitest, real but narrow.** Added 2026-08-15. It covers the destination-intersection
invariants (`server/lib/destination-intersection.ts`) and nothing else yet. Every test in it was
verified to fail when the behaviour it names is reverted. It needs no database, no network and no API
quota, so it is safe to run anywhere, any time, including inside subagents.

**`npm run check:ratchet` — the type gate.** Raw `npm run check` carries **308 pre-existing errors**
across 58 files, so it has never passed and cannot block anything on its own. The ratchet
(`scripts/tsc-ratchet.sh`) compares against the committed per-file baseline in `.tsc-baseline` and
exits 1 if **any file** gains an error — so fixing three in one file while adding three in another
still fails, which a total-only check would miss. It prints the offending file and the exact errors.

The baseline is a **ceiling, not a target**. When you genuinely reduce the count, re-baseline
deliberately with `npm run check:ratchet -- --update` and commit `.tsc-baseline` alongside the change
that earned it.

**There is still no ESLint config.** Gate Ladder rung 3 remains unavailable, and rung 5 exists only
for the code that has tests. Do not claim "lint passes" — there is nothing to run. Say what you
actually ran. `gate-engineer` owns the remaining gaps: coverage beyond the two tested modules, and a
runtime detector for the route-registration and refetch-wave traps.

---

## Architecture entry points

| File | Role |
|---|---|
| `server/index.ts` | Express bootstrap — CORS, HTML-integrity middleware, request logging, port bind, cron start, Neon keepalive |
| `server/routes.ts` | Central hub (1,200+ lines) — `registerRoutes(app)` declares most `/api/*` handlers inline and mounts the sub-routers |
| `server/routes/` | **Mostly orphaned.** Only `stream-search-routes.ts` is loaded (dynamic import in `routes.ts`). The other five are commented out — see Known traps |
| `server/authentic-search-service.ts` | The destination-search pipeline: cache check → API fan-out → hash-set intersection |
| `server/amadeus-service.ts` | Amadeus client, rate-limit window, retry |
| `server/amadeus-config.ts` | `AmadeusConfig` singleton — test vs production credential + hostname selection |
| `server/db.ts` | Neon HTTP + Drizzle instance, `executeWithRetry`, `safeExecute` |
| `shared/schema.ts` | All 42 Drizzle tables + Zod insert schemas — source of truth for the data model |
| `client/src/App.tsx` | All client routes via **Wouter**, plus the landing-vs-app domain split |
| `client/src/lib/queryClient.ts` | `apiRequest()` + `getQueryFn()` + the shared `QueryClient` defaults |
| `client/src/components/search-form.tsx` | The primary entry surface for the core loop |

---

## On every task

1. Check the `npm run dev` terminal for server errors before making changes
2. Run `npm test` before closing any task that touched tested code — it is fast and it is real
3. Run `npm run check:ratchet` before closing any task that touched TypeScript. It must exit 0
4. Never run `npm run db:push` against a database you have not confirmed is the dev one
5. Never spend production Amadeus quota to test a code path a cached fixture would prove

### The standard task shape

```
0  Reported from outside this session? → REPORT INTAKE first (Rule 15). Mismatch = stop.
     Triaging a deployed environment at all? → version check FIRST (below).
1  Prior-art sweep — cheap, always:
     grep instruction-history.toon        — has this been tried, and did it fail?
     grep docs/verification-registry.md   — is there an active criterion here?
     grep replit.md "Recent Changes"      — was this deliberately built this way?
2  Net-new surface only → architect ∥ domain-expert ∥ ux-process-quality  (ONE dispatch)
3  Implement. Tests/fixtures are written in the same pass as the code, never as a follow-up.
4  Prove it: real-system reproduction + negative control  (Rule 10)
5  Background fan-out: verifier ∥ qa-reviewer ∥ product-owner
6  Close: Gate Ladder rung + reason (Rule 9) → VC entries → toon entry
```

Step 1 costs seconds. Step 4 is what separates a fix from a hypothesis — do not report step 3 as done
without it. Test coverage exists for the intersection invariants only, so for everything else step 4
remains the *only* thing standing between a claim and a regression.

---

## Default parallelisation

> **Parallelise on artefact-disjointness, not on conceptual separateness.** Two activities may run
> concurrently when the set of files each *writes* is provably disjoint, or when one writes only
> artefacts the other does not consume.

- Any task touching schema + frontend + docs: dispatch `dba`, `developer` and `product-owner` in a
  single orchestrator pass.
- `qa-reviewer`, `verifier` and `product-owner` run in background after `developer` completes —
  never wait for them before reporting progress.
- Implementation agents run in parallel **only in worktrees** — otherwise they collide mid-edit.
- Never let two agents append to the same append-only file (`instruction-history.toon`,
  `docs/verification-registry.md`) concurrently. Serialise, and use `Edit`, never `Write`.
- Never run `architect` → `developer` sequentially if architect only produces a spec — developer can
  start on the spec immediately.
- Do not run two `npm run check` invocations in parallel; each loads the whole TS program.
- **Never fan out agents that each call the Amadeus API.** The rate-limit window is process-wide and
  the test tier allows *2 requests/minute*. Parallel API-touching agents will 429 each other.
- **Model choice**: default to Sonnet when dispatching agents; escalate per **Model efficiency**.

---

## Deployed-environment triage — version check (MANDATORY)

Before investigating any bug reported on a deployed URL (`highflyve.com`, `beta.highflyve.com`, or a
Replit deployment):

```bash
git rev-parse --short HEAD          # local commit you are reading
curl -s https://<deployed-host>/api/version | jq .
```

`GET /api/version` is served from `server/routes.ts` and reads `version.json`. Also check the
`VersionDisplay` component in the running UI.

**If the deployed version does not match local HEAD:**
- STOP triage immediately
- Report: "The deployed version (`<x>`) differs from the local code I am reading (`<y>`). Symptoms
  may not reflect the current codebase."
- Ask for a redeploy before continuing, unless the user explicitly wants the old code investigated

The browser also caches the JS bundle and there is a service worker (`client/public/sw.js`) — a user
can run an old bundle against a new server indefinitely. Confirm versions match before spending time.

---

## Stack (quick reference)

| Layer | Technology |
|---|---|
| Backend | Node 20 + Express 4 + TypeScript (ESM, `tsx` in dev, `esbuild` bundle in prod) |
| Database | Neon serverless PostgreSQL over HTTP (`@neondatabase/serverless` + `drizzle-orm/neon-http`) |
| Frontend | React 18 + **Wouter** + TanStack Query v5 + shadcn/ui (47 primitives) + Tailwind |
| Forms | React Hook Form + Zod (`drizzle-zod` insert schemas from `shared/schema.ts`) |
| Flight/hotel data | **Amadeus** (primary), Kiwi (`kiwi-service.ts`), OpenFlights (fallback route/airport data) |
| AI | OpenAI **gpt-4o** — `server/openai-recommendation-service.ts` only |
| Auth | Passport OAuth: Google, Facebook, Microsoft + guest users; `express-session` (PG store / memorystore) |
| Object storage | Google Cloud Storage via Replit object storage integration |
| Maps / images | Mapbox GL, Unsplash city imagery, `sharp` for image processing |
| Deploy | Replit autoscale (`.replit`) — `npm run build` then `npm start` |
| Analytics | Google Analytics (`VITE_GA_MEASUREMENT_ID`) |

---

## Canonical files

| File | Purpose |
|---|---|
| `shared/schema.ts` | Drizzle source of truth — 42 tables. Changes reach the DB only via `npm run db:push` |
| `replit.md` | Architecture reference and the running "Recent Changes" log — the closest thing to design history |
| `instruction-history.toon` | Single canonical session log — append only, never delete |
| `docs/verification-registry.md` | Success criteria (`VC-XXXX`) for every observable behaviour change |
| `VERSION_MANAGEMENT.md` + `version.json` | Version scheme and the value `/api/version` reports |
| `domain-notes.md` | Domain Expert judgements on travel/aviation fit (created on first write) |
| `ux-notes.md` | UX and Process Quality findings (created on first write) |
| `gtm-notes.md` | Growth/positioning observations (created on first write) |

---

## Non-negotiable rules (enforced every session)

1. **Route registration order** — the Vite/static catch-all in `server/index.ts` is mounted *after*
   `registerRoutes(app)` and swallows everything registered after it. Any new `/api` route must be
   registered inside `registerRoutes()` in `server/routes.ts`, never after the `setupVite`/
   `serveStatic` call. A route mounted late returns **HTML instead of JSON** and looks like a broken
   response shape, not a routing bug.
   → detail in `.claude/rules/route-registration.md`

2. **Schema changes go through `shared/schema.ts` + `npm run db:push`.** There is no migration
   review step and `push` can be destructive on a column rename. Every schema change states, in the
   toon entry, whether it is additive or destructive and what was checked.
   → full procedure in `.claude/rules/schema-changes.md`

3. **Amadeus API discipline** — check the cache before the API, respect the rate-limit window, never
   hardcode credentials or hostnames, never assume the test tier has the same airport coverage as
   production.
   → environments, quotas and the working-airport list in `.claude/rules/amadeus-api.md`

4. **Data authenticity** — production domains serve authentic API data only. No synthetic fallback,
   no invented flights, no placeholder prices ever reaches a `highflyve.com` response. Development
   fallbacks are permitted and MUST be visibly marked.
   → `.claude/rules/data-authenticity.md`

5. **Cache coherence** — there are five cache layers between a user and Amadeus. Any change to a
   result shape must be reflected in every layer that stores it, or stale entries deserialise into
   the new code and fail in ways that reproduce only after a cold start.
   → the five layers and their TTLs in `.claude/rules/cache-layers.md`

6. **Provider parity** — search is delivered through several pipelines (authentic search,
   multi-provider search, streaming search, Amadeus routes, Kiwi). A behaviour change to one is a
   change to all of them unless the task explicitly scopes otherwise.
   → sibling map and checklist in `.claude/rules/provider-parity.md`

7. **Share codes are the access-control boundary.** Collaborative plans, shared results and
   itineraries are reached by share code, not by session — **every route in `enhanced-routes.ts` is
   unauthenticated**, so possession of the token is the whole of the access control. Any new shared
   surface must scope every query by its share code and must not leak a creator's other trips,
   email, or search history. **Generate tokens with `generateShareToken()` from
   `server/lib/share-token.ts`** — never `Math.random()`, which is not a CSPRNG.

8. **Instruction history** — every session ends with an entry appended to `instruction-history.toon`.
   → format in `.claude/rules/instruction-history.md`

9. **Gate Ladder** — every defect fixed is enforced at the highest achievable rung. In this repo
   rungs 3 and 5 do not exist yet, so **closing at rung 6 or 7 requires a written reason**, recorded
   as a `gate:` line in the toon entry.
   → ladder, what is actually available here, and worked examples in `.claude/rules/gate-ladder.md`

10. **Evidence standard** — a fix is a hypothesis until it is proven. Reproduce against the real
    system; ship a negative control showing the unsafe version failing; never treat an evidence
    source's silence as evidence without confirming it could have spoken.
    → the eight items in `.claude/rules/evidence-standard.md`

11. **Verification logging** — every task that changes observable behaviour (routes, services,
    schema, search results, shared surfaces) appends success criteria to
    `docs/verification-registry.md` and adds `verificationRef: [VC-XXXX]` to the toon entry.
    → `.claude/rules/verification-logging.md`

12. **Query invalidation — one wave per action.** One user action must produce exactly one refetch
    wave. A second wave is always a defect.
    → mechanisms and detection in `.claude/rules/query-invalidation.md`

13. **`replit.md` is the architecture doc.** Any change to a search pipeline, cache layer, provider
    integration, or the route surface updates it in the same task.

14. **Secrets** — `.env` is never committed and never printed. New environment variables are added to
    the table in `replit.md` with what they do and which environment needs them.

15. **Report intake** — nothing reported from outside this session gets investigated until four steps
    have run: **provenance** (what version was it observed against — mismatch = STOP; and was the
    service worker cleared?), **already settled?** (toon, verification registry, `replit.md`),
    **read the code first** including the live-path check, and **separate symptom from diagnosis**
    (the symptom is evidence; the stated cause is a hypothesis for `verifier`). Every intake ends in
    a stated outcome — `LIVE` / `STALE` / `SETTLED` / `UNVERIFIABLE` / `ALTERED` — before any code is
    touched.
    → the four steps, the paste template and the outcomes in `.claude/rules/report-intake.md`

16. **Say what will fire, before you fire it** — before any action that deploys, mutates a shared
    database, or spends production API quota (`npm run db:push`, a Replit deploy, a search against
    production Amadeus credentials), state in one line: what runs, against which environment, and
    with which credentials. Reading the config is not sufficient — `AMADEUS_ENV` falls back to
    sniffing `REPLIT_DOMAIN`, and `.replit` deploys build and run without a review step.

---

## Code quality (non-negotiable)

- Named React imports only — never `import React, { useState }` (breaks Vite chunking)
- `import.meta.env` in client code — **never** `process.env`
- Icons: Edit→`Pencil`, Delete→`Trash2`, View→`Eye`, Add→`Plus` (lucide-react)
- Icon-only buttons need Tooltip wrappers
- No inner page scrollbars — `overflow-y-auto` on inner divs is banned
- No debug routes left exposed in production (`/api/debug/environment` already exists — do not add more)
- Every `useQuery` on auth-gated data has `enabled: !!user`, and consumers guard with `== null`
- Money is never a float in a comparison — use the helpers in `client/src/lib/formatMoney.ts` and
  `server/currency-validator.ts`

**Standards under migration — state the real position, not the aspiration:**

- **HTTP client** — `apiRequest()` / `getQueryFn()` in `client/src/lib/queryClient.ts` are the
  intended client. Raw `fetch` is still widespread. Do not add new raw `fetch`; existing raw fetch is
  not a review finding on an unrelated diff.
- **`any` typing** — banned in *new* code. `tsconfig` is `strict: true` and `npm run check` is the
  hard gate. Pre-existing `any` is not a review finding; do not sweep for it with grep.
- **`server/routes/`** — five of the six modules are dead code (commented out of both `index.ts` and
  `routes.ts`). Their live equivalents are inline in `routes.ts`. Do not "fix" a bug by editing an
  orphaned module — verify the file is actually loaded first.
- **Duplicate service families** — airport resolution exists in `unified-airport-service.ts`,
  `universal-airport-resolver.ts`, `api-constrained-resolver.ts` and `airport-service.ts`; search
  exists in four services. Consolidation is the target; adding a fifth is not.

---

## Model efficiency

Use the most efficient model that will do the job well. Reserve Opus and Fable for work whose
specific value a cheaper tier cannot deliver — never as a default and never "just in case".

- **Sonnet is the default** tier for planning and building — features, refactors, most reviews.
- **Haiku** for mechanical, single-file, no-dependency work — the `junior-developer` scope.
- **Opus / Fable — justify up.** Escalate only for deep cross-cutting reasoning a Sonnet pass would
  likely get wrong: net-new data-model/API design, adversarial correctness review, AI prompt work.
  State the reason in the plan or in the dispatching call.
- This governs `Agent` `model:` overrides and `Workflow` `agent(..., {model, effort})` too. Omit the
  override to inherit the session tier; add it only for a named hard case.

---

## Workers and agents

Read the relevant agent file before starting any task. All agents live in `.claude/agents/`.
Load only what the task needs.

| Agent file | Role | Model |
|---|---|---|
| `orchestrator.md` | Plans, assigns, merges, validates. Owns the toon entry | `opus` |
| `architect.md` | Data model + API contract design | `opus` |
| `verifier.md` | **Adversarial verification — refutes findings and fix claims before they reach the user** | `opus` |
| `qa-reviewer.md` | Code review gate before merge (diff-derived checklist) | `opus` |
| `ai-agent-builder.md` | OpenAI prompts, recommendation interfaces, cost/latency | `opus` |
| `developer.md` | Full-stack feature implementation | `sonnet` |
| `dba.md` | `shared/schema.ts`, `db:push` safety, query strategy, cache tables | `sonnet` |
| `api-integration.md` | **Amadeus / Kiwi / OpenFlights — quota, caching, provider parity, resolver correctness** | `sonnet` |
| `gate-engineer.md` | Builds the gates this repo still lacks — the tsc ratchet, lint rules, runtime detectors, and coverage beyond the one tested module | `sonnet` |
| `devops.md` | Replit config, build, env vars, deployment mechanics | `sonnet` |
| `platform-reliability.md` | Pre-deploy readiness, Neon behaviour, cron jobs, smoke tests, rollback | `sonnet` |
| `domain-expert.md` | Air travel + group-trip-planning domain advisory | `sonnet` |
| `ux-process-quality.md` | UX review + Lean/Six Sigma workflow critique (2 modes) | `sonnet` |
| `mobile-design-reviewer.md` | Mobile/PWA pattern audit after frontend changes | `sonnet` |
| `growth-marketing.md` | Positioning, acquisition loops, ICP for a consumer travel product | `sonnet` |
| `product-owner.md` | `replit.md`, business rules, instruction history | `haiku` |
| `junior-developer.md` | Single-file, no-dependency changes | `haiku` |

**This table is the single source of truth for agent models.** Agent files must not restate it.

`verifier` is `opus` on evidence, not preference: in the source project an audit measured that
roughly half of all findings were materially altered by adversarial review, and two were exactly
inverted. That ratio is worse, not better, in a repo whose automated coverage is one module deep.

---

## Known traps (quick reference)

Every row carries its **Gate Ladder rung** (Rule 9). `[rung 1–5]` means a mechanism enforces it.
**`[rung 7 — ungated]` means nothing catches this but you reading it** — those rows are the
`gate-engineer` backlog. If you cite an ungated row during a task, you nearly hit it again: hand it
to `gate-engineer` as a promotion candidate.

| Trap | Fix |
|---|---|
| API route returns HTML | **[rung 7 — ungated]** The route was mounted after the Vite/static catch-all. Register inside `registerRoutes()`. `server/index.ts:259` re-mounts `bookingRouter` *after* `setupVite` — that registration is dead; the live one is `routes.ts:744` |
| Editing an orphaned route module | **[rung 7 — ungated]** `server/routes/{flight,user,search,collaborative,admin}-routes.ts` are commented out everywhere. Only `stream-search-routes.ts` is loaded. Grep for the import before editing |
| Amadeus 429 in dev | **[rung 7 — ungated]** The test tier is capped at **2 requests/minute** (`amadeus-service.ts:41`). Never fan out parallel agents or parallel searches against it |
| Test-tier airport gaps | **[rung 7 — ungated]** CDG/LHR/ORY have no test data; MAD/AMS/FRA do. A search "failing" in dev is usually coverage, not a bug — confirm against `amadeus-working-airports.ts` before triaging |
| Wrong Amadeus credentials | **[rung 7 — ungated]** `AMADEUS_ENV` decides; if unset it falls back to domain sniffing on `REPLIT_DOMAIN`. Set `AMADEUS_ENV` explicitly rather than relying on the fallback |
| Neon connection drop (`57P01`) | **[rung 4 — `executeWithRetry` + 4-min keepalive]** Neon sleeps after ~5 min idle. Wrap DB work in `executeWithRetry`/`safeExecute`; a bare `db.query` will surface the drop to the user |
| `db:push` data loss | **[rung 7 — ungated]** `drizzle-kit push` will drop-and-recreate on some column changes. Additive-only unless explicitly confirmed; see `.claude/rules/schema-changes.md` |
| Cron jobs "not running" | **[rung 7 — ungated]** `cronJobManager.start()` only runs when `NODE_ENV=production` (`server/index.ts:175`). Not a bug in dev |
| Stale cache after a shape change | **[rung 7 — ungated]** Five layers cache search results (see Rule 5). Bump the cache key when the shape changes or old entries deserialise into new code |
| Departure city in results | **[rung 5 — `destination-intersection.test.ts`]** The intersection excludes every departure airport as its final step. Regressions look like "why is Madrid a destination from Madrid". **Two known gaps the tests document rather than fix: exclusion is by exact code (a `LON` departure does not exclude `LHR`), and the single-origin path does not exclude at all** — VC-0003 and VC-0004 |
| Direct-flight guarantee broken | **[rung 7 — ungated]** Every destination-search call must pass `nonStop=true`. Dropping it silently turns the core promise of the product into "flights exist, somehow". The one invariant of the four with no test — it lives at the API call site, not in the pure module |
| IATA normalisation | **[rung 5 — `destination-intersection.test.ts`]** Codes are uppercased, trimmed, 3-letter validated and deduped per origin before intersection. Skipping it produces empty intersections that look like "no destinations found" |
| Smallest set must drive | **[rung 5 — `destination-intersection.test.ts`]** The intersection drives from the smallest normalised set with early exit; driving from the first origin instead is silently correct but costs multiples of the work on the hot path |
| React default import | **[rung 7 — ungated]** Causes Vite chunk failures — named imports only |
| `process.env` in client | **[rung 7 — ungated]** Use `import.meta.env` |
| `@/lib/` not found | **[rung 2 — `npm run check`, as a ratchet]** `strict` tsc catches missing exports and bad aliases — but the baseline is 308 errors, so filter to the files you touched |
| `for...of` over a Set | **[rung 2 — `npm run check`]** No `target` in `tsconfig.json`, so direct iteration trips `TS2802` (downlevelIteration). Use `Array.from(...)` — the convention across `server/` |
| Service worker serving old bundle | **[rung 7 — ungated]** `client/public/sw.js` caches aggressively. Hard-reload before believing a deployed-frontend bug report |
| Share code leaks creator data | **[rung 7 — ungated]** Scope every shared-surface query by share code; never return the creator's other trips, email or history |
| Share token from `Math.random()` | **[rung 5 — `share-token.test.ts`]** Share tokens are the only access control on 9 unauthenticated itinerary routes. Use `generateShareToken()` (`crypto.randomBytes`, 128 bits). **Tokens minted before 2026-08-15 are ~31 bits of non-CSPRNG output behind a `Date.now()` prefix and remain weak — VC-0007** |
| New type error hides in the 308 | **[rung 2 — `npm run check:ratchet`]** Raw `npm run check` has never passed, so a new error is invisible. The ratchet fails per-file against `.tsc-baseline` |

A trap table where most rows are ungated is a backlog, not a safety net. That is the honest state of
this repo today, and it is why `gate-engineer` exists.

---

## Session protocol

**Start**: Read this file → read `replit.md` for the feature area → check the last 3 entries in
`instruction-history.toon` → run the prior-art sweep (step 1 of the task shape) → load the relevant
agent file

**End**: Run the orchestrator **Definition of Done** (diff-derived, in `orchestrator.md`) → decide
the **Gate Ladder rung** for anything fixed → run `npm run check` → write the
`instruction-history.toon` entry including the `gate:` line and any FALSE START / VALIDATION MISS
worth keeping → append `VC-XXXX` criteria → update `replit.md` if the architecture moved

`/session-close` runs the closing half of this protocol.

## Finishing temporary worktrees

After a task merges and all sessions using its temporary worktree have exited,
the owning job or merge coordinator runs this from the primary checkout:

```sh
bash scripts/finish-worktree.sh /absolute/path/to/worktree main
```

Pass the actual merge target as the second argument. If the helper retains the
worktree, include its path, size and reason in the handoff. Squash merges may
require manual review because Git cannot prove commit ancestry.
