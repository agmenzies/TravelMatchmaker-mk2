---
paths:
  - "server/**"
---

# Route registration — the catch-all trap

## The rule

> Every `/api` route is registered **inside `registerRoutes(app)`** in `server/routes.ts`, before
> `setupVite()` / `serveStatic()` is called in `server/index.ts`.

## Why

`server/index.ts` does this, in this order:

```
131   const server = await registerRoutes(app);     ← all real routes register here
159   if (app.get("env") === "development") {
160     await setupVite(app, server);               ← Vite middleware: catch-all
162     serveStatic(app);                           ← static + SPA fallback: catch-all
259   app.use(bookingRouter);                       ← DEAD. Registered after the catch-all
```

Express matches middleware in registration order. Anything registered after the Vite/static
catch-all never receives a request — the catch-all answers first and returns `index.html`.

The symptom is not a 404. It is a **200 with an HTML body**, which surfaces as a JSON parse error in
the client and reads like a response-shape bug. `replit.md` records this happening once already:
*"Fixed destination search endpoint returning HTML instead of JSON by adding direct route
registration in main routes.ts"*.

`server/index.ts:259` is a live example of the mistake: `bookingRouter` is mounted there and the
mount is dead. The one that works is `routes.ts:744`, inside `registerRoutes`.

## What to do

1. Add the handler inside `registerRoutes()` in `server/routes.ts`, or inside a sub-router that
   `registerRoutes()` mounts (`enhanced-routes.ts`, `amadeus-routes.ts`, `booking-router.ts`)
2. Verify before reporting done:
   ```bash
   curl -s localhost:5000/api/<your-path> | head -c 200
   ```
   JSON is a pass. `<!DOCTYPE html>` means you are behind the catch-all
3. Check the path is not already handled somewhere else. Duplicate registration is legal and silent —
   the first matching handler wins, and the other becomes dead code that someone will edit later:
   ```bash
   grep -rn "'/api/<path>'\|\"/api/<path>\"" server/ --include="*.ts"
   ```

## The orphaned-module corollary

`server/routes/` contains six modules. Five are commented out of both `index.ts` and `routes.ts`:

```
flight-routes.ts  user-routes.ts  search-routes.ts  collaborative-routes.ts  admin-routes.ts
```

Only `stream-search-routes.ts` is loaded, and only via a dynamic import inside a handler in
`routes.ts`. Their live equivalents are inline in `routes.ts`.

**Before editing anything under `server/routes/`, prove it is loaded:**

```bash
grep -rn "routes/<module-name>" server/ --include="*.ts"
```

If every hit is a comment, you are about to write a perfect fix that does nothing.

## Gate status

`[rung 7 — ungated]` for both halves. Both are `gate-engineer` candidates:

- A startup assertion that walks the Express router stack and fails if any `/api` handler sits after
  the catch-all (rung 4, dev-only)
- A build check that fails when a file in `server/routes/` has no non-comment importer (rung 2)
