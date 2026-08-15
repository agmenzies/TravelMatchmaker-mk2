# Schema changes — the push model

`shared/schema.ts` is the source of truth for 42 tables. It reaches the database through
`npm run db:push` (`drizzle-kit push`), which compares the schema file to the live database and
applies the difference **directly**.

There is no reviewed migration file in this workflow. `drizzle.config.ts` points `out` at
`migrations/`, but nothing in the deploy path applies migrations — `push` is the mechanism. That
means the review step that a migration file would give you has to be performed by you, before you
press enter.

---

## Before every push

1. **Confirm which database you are pointed at.**
   ```bash
   grep -o '@[^/]*' .env | head -1        # the host, without printing the credentials
   ```
   Never push at a database you have not confirmed is the dev one, and never print the full
   connection string.

2. **Classify the change.**

   | Additive (safe) | Destructive (stop and think) |
   |---|---|
   | New table | Dropping a table or column |
   | New nullable column | Renaming a column or table |
   | New index | Changing a column type |
   | New enum value | Narrowing a constraint or adding NOT NULL to an existing column |

   Drizzle cannot tell a rename from a drop-plus-add. Left to itself it may resolve a rename as
   **drop the old column and create a new empty one**, taking the data with it.

3. **Read the plan `push` prints before accepting it.** Never accept a plan containing a `DROP` you
   did not intend. If it offers to "rename or create", answer deliberately.

4. **Every new NOT NULL column gets a default.** The tables have rows; a NOT NULL column with no
   default cannot be added to a populated table.

5. **Export the Zod insert schema** alongside the table, matching the convention already in the file,
   and tell `developer` which client-facing types move.

6. **Record the classification in the toon entry** — additive or destructive, and what you checked.

---

## Neon specifics

- The connection is **HTTP-based** (`@neondatabase/serverless` + `drizzle-orm/neon-http`). There is
  no persistent connection pool; every query is a round trip. Batch aggressively
- The instance **sleeps after ~5 minutes idle**. `server/index.ts` runs a 4-minute keepalive and
  `server/db.ts` exposes `executeWithRetry` / `safeExecute` which retry `57P01`, `08003`, `08006`,
  `08001`, `ECONNRESET` and friends with exponential backoff
- **Every database call in application code goes through one of those wrappers.** A bare call
  surfaces a normal Neon sleep as a user-visible error
- A push against a sleeping instance may take several seconds to start. That is not a failure

---

## Cache tables are a contract

`origin_destination_cache`, `flight_cache` and `city_images` are read by running code on the hot
path. Changing one of their shapes without changing the cache key means existing rows deserialise
into new code — see `.claude/rules/cache-layers.md`. `origin_destination_cache.environment` is a
safety boundary, not metadata: it keeps dev/test-tier data out of production responses
(`.claude/rules/data-authenticity.md`).

---

## After the push

- [ ] `npm run check` clean
- [ ] The app boots and the endpoints that read the changed tables return JSON
- [ ] Any Zod insert schema and client type updated in the same task
- [ ] `replit.md` updated if the change is structural
- [ ] `VC-XXXX` criterion written for the new observable behaviour

---

## What not to do

- Do not hand-edit anything in `migrations/` and expect it to run
- Do not push from a subagent — schema changes are serialised and belong to `dba`
- Do not push and deploy in the same breath. Push, verify the app against the new shape locally,
  then deploy
