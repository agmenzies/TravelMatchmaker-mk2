/**
 * The destination intersection — the core of the product promise.
 *
 * Extracted from AuthenticSearchService so the invariants can be tested without
 * a network call, an API key, or a database. The service delegates to this module;
 * it is not a second implementation.
 *
 * Invariants this module owns (see .claude/rules/amadeus-api.md):
 *   2. IATA normalisation — uppercase, trimmed, 3-letter validated, de-duplicated per origin
 *   3. Smallest normalised set drives the intersection, with early exit on first miss
 *   4. Departure airports are excluded from the final result set
 *
 * Invariant 1 (`nonStop=true`) is enforced upstream, at the API call site.
 */

export interface DepartureOrigin {
  city: string;
  iataCode: string;
}

export interface IntersectionStats {
  /** The origin whose normalised set drove the intersection. Null when there was no intersection to run. */
  driverOrigin: string | null;
  /** Size of the driving set. */
  driverSize: number;
  /** Sum of all normalised set sizes — the O(∑|Li|) term. */
  totalInputSize: number;
  /** Membership checks actually performed — lower than driverSize × (m−1) when early exit fires. */
  membershipChecks: number;
  /** Destinations dropped because they were also departure airports. */
  excludedDepartures: number;
  /** Per-origin normalised set sizes, in the order the origins were supplied. */
  normalisedSizes: number[];
}

export interface IntersectionResult {
  destinations: Set<string>;
  stats: IntersectionStats;
}

const EMPTY_STATS: IntersectionStats = {
  driverOrigin: null,
  driverSize: 0,
  totalInputSize: 0,
  membershipChecks: 0,
  excludedDepartures: 0,
  normalisedSizes: [],
};

/**
 * Normalise a single IATA code: trim, uppercase, and require exactly three A–Z letters.
 * Returns null for anything that is not a valid IATA code, so callers cannot
 * accidentally carry an unvalidated string into the intersection.
 */
export function normaliseIataCode(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const normalised = raw.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalised) ? normalised : null;
}

/** Normalise and de-duplicate one origin's destination list. */
export function normaliseDestinationSet(raw: Iterable<string>): Set<string> {
  const out = new Set<string>();
  // Array.from rather than `for...of` over the iterable: tsconfig sets no `target`,
  // so direct iteration trips TS2802 (downlevelIteration). Matches the convention
  // used across server/ for exactly this reason.
  for (const code of Array.from(raw)) {
    const normalised = normaliseIataCode(code);
    if (normalised !== null) out.add(normalised);
  }
  return out;
}

/**
 * Find the destinations reachable from every supplied departure airport.
 *
 * @param destinationSets destinations per origin, keyed by the origin's IATA code
 * @param departures      the origins, in the order the user supplied them
 */
export function computeCommonDestinations(
  destinationSets: Map<string, Set<string>>,
  departures: DepartureOrigin[],
): IntersectionResult {
  if (departures.length === 0) {
    return { destinations: new Set<string>(), stats: { ...EMPTY_STATS } };
  }

  // NOTE: preserved from the original implementation — the single-origin path returns the
  // raw set, WITHOUT normalisation and WITHOUT departure exclusion, while the multi-origin
  // path applies both. This asymmetry is documented and tested rather than silently changed;
  // see VC-0004 in docs/verification-registry.md.
  if (departures.length === 1) {
    const singleSet = destinationSets.get(departures[0].iataCode);
    const destinations = new Set(singleSet || []);
    return {
      destinations,
      stats: {
        ...EMPTY_STATS,
        driverOrigin: departures[0].iataCode,
        driverSize: destinations.size,
        totalInputSize: destinations.size,
        normalisedSizes: [destinations.size],
      },
    };
  }

  // Step 1 — normalise and de-duplicate each origin list (invariant 2)
  const normalisedSets: Set<string>[] = [];
  const setInfos: { originCode: string; size: number; index: number }[] = [];

  for (let i = 0; i < departures.length; i++) {
    const originCode = departures[i].iataCode;
    const normalisedSet = normaliseDestinationSet(destinationSets.get(originCode) || new Set());
    normalisedSets.push(normalisedSet);
    setInfos.push({ originCode, size: normalisedSet.size, index: i });
  }

  // Step 2 — the smallest set drives the intersection (invariant 3)
  const ordered = [...setInfos].sort((a, b) => a.size - b.size);
  const driverIndex = ordered[0].index;
  const driverSet = normalisedSets[driverIndex];

  // Step 3 — membership check against every other set, early exit on first miss
  const common = new Set<string>();
  let membershipChecks = 0;

  for (const destination of Array.from(driverSet)) {
    let inAllSets = true;
    for (let i = 0; i < normalisedSets.length; i++) {
      if (i === driverIndex) continue;
      membershipChecks++;
      if (!normalisedSets[i].has(destination)) {
        inAllSets = false;
        break;
      }
    }
    if (inAllSets) common.add(destination);
  }

  // Step 4 — a departure airport is never a destination (invariant 4)
  const departureCodes = new Set(departures.map((d) => d.iataCode.trim().toUpperCase()));
  const destinations = new Set<string>();
  let excludedDepartures = 0;

  for (const destination of Array.from(common)) {
    if (departureCodes.has(destination)) {
      excludedDepartures++;
    } else {
      destinations.add(destination);
    }
  }

  return {
    destinations,
    stats: {
      driverOrigin: ordered[0].originCode,
      driverSize: driverSet.size,
      totalInputSize: normalisedSets.reduce((sum, set) => sum + set.size, 0),
      membershipChecks,
      excludedDepartures,
      normalisedSizes: normalisedSets.map((s) => s.size),
    },
  };
}
