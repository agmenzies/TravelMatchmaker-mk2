import { randomBytes } from "crypto";

/**
 * Share tokens ARE the access control for collaborative itineraries.
 *
 * Every route in server/enhanced-routes.ts is unauthenticated — there is no `requireAuth`
 * anywhere in that file — so possession of the token is what grants read access to a trip,
 * its participants and its votes, and write access to voting and flight booking. The optional
 * password only applies where an organiser set one.
 *
 * That makes the token a secret, and a secret must come from a CSPRNG.
 *
 * The previous generator was:
 *
 *     `itinerary-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
 *
 * which is roughly 31 bits from `Math.random()` — V8's xorshift128+, a non-cryptographic PRNG
 * whose internal state is recoverable from its own output — behind a `Date.now()` prefix that
 * an attacker can narrow from the trip's creation time. Anyone can mint tokens themselves via
 * the unauthenticated POST /api/itinerary/create, which is the sequence of observations such
 * an attack needs.
 *
 * 16 bytes from `crypto.randomBytes` is 128 bits, base64url-encoded to 22 characters.
 * With the longest prefix in use this stays inside the `varchar(50)` share_code column.
 *
 * Backward compatibility: tokens are looked up by exact string equality, so existing links
 * keep working. Old weak tokens remain weak — see VC-0007.
 */

const TOKEN_BYTES = 16;

/** Maximum prefix length that keeps the result inside share_code's varchar(50). */
export const MAX_PREFIX_LENGTH = 27;

export function generateShareToken(prefix: string): string {
  if (!/^[a-z][a-z0-9-]*$/.test(prefix)) {
    throw new Error(`Invalid share token prefix: ${JSON.stringify(prefix)}`);
  }
  if (prefix.length > MAX_PREFIX_LENGTH) {
    throw new Error(
      `Share token prefix "${prefix}" is ${prefix.length} chars; max ${MAX_PREFIX_LENGTH} to fit varchar(50)`,
    );
  }
  return `${prefix}-${randomBytes(TOKEN_BYTES).toString("base64url")}`;
}
