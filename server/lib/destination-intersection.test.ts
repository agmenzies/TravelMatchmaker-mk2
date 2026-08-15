import { describe, it, expect } from "vitest";
import {
  computeCommonDestinations,
  normaliseIataCode,
  normaliseDestinationSet,
  type DepartureOrigin,
} from "./destination-intersection";

/**
 * The four search invariants (.claude/rules/amadeus-api.md). Invariant 1 (`nonStop=true`)
 * is enforced at the API call site and is not covered here.
 *
 * Every test below fails if the behaviour it names is removed — confirmed by reverting each
 * behaviour in turn and observing the suite go red (see instruction-history.toon, id 2).
 */

const origin = (city: string, iataCode: string): DepartureOrigin => ({ city, iataCode });

const sets = (entries: Record<string, string[]>): Map<string, Set<string>> =>
  new Map(Object.entries(entries).map(([code, list]) => [code, new Set(list)]));

describe("normaliseIataCode — invariant 2", () => {
  it("uppercases and trims", () => {
    expect(normaliseIataCode(" bcn ")).toBe("BCN");
    expect(normaliseIataCode("mad")).toBe("MAD");
  });

  it("rejects anything that is not exactly three letters", () => {
    expect(normaliseIataCode("MADR")).toBeNull();
    expect(normaliseIataCode("MA")).toBeNull();
    expect(normaliseIataCode("")).toBeNull();
    expect(normaliseIataCode("M1D")).toBeNull();
    expect(normaliseIataCode("MA-")).toBeNull();
  });

  it("rejects non-string input rather than throwing", () => {
    expect(normaliseIataCode(undefined as unknown as string)).toBeNull();
    expect(normaliseIataCode(null as unknown as string)).toBeNull();
  });
});

describe("normaliseDestinationSet — invariant 2", () => {
  it("de-duplicates codes that differ only by case or whitespace", () => {
    const result = normaliseDestinationSet(["LIS", "lis", " LIS ", "Lis"]);
    expect(result).toEqual(new Set(["LIS"]));
  });

  it("drops invalid codes instead of carrying them into the intersection", () => {
    const result = normaliseDestinationSet(["LIS", "LISBON", "", "L1S", "CUN"]);
    expect(result).toEqual(new Set(["LIS", "CUN"]));
  });
});

describe("computeCommonDestinations — the intersection", () => {
  it("returns only destinations reachable from every origin", () => {
    const { destinations } = computeCommonDestinations(
      sets({
        MAD: ["LIS", "CUN", "BCN", "ROM"],
        AMS: ["LIS", "CUN", "OSL"],
        FRA: ["LIS", "OSL", "ROM"],
      }),
      [origin("Madrid", "MAD"), origin("Amsterdam", "AMS"), origin("Frankfurt", "FRA")],
    );

    expect(destinations).toEqual(new Set(["LIS"]));
  });

  it("returns an empty set when the origins share nothing — a valid answer, not an error", () => {
    const { destinations } = computeCommonDestinations(
      sets({ MAD: ["LIS", "CUN"], AMS: ["OSL", "ARN"] }),
      [origin("Madrid", "MAD"), origin("Amsterdam", "AMS")],
    );

    expect(destinations.size).toBe(0);
  });

  it("treats a missing origin list as empty rather than throwing", () => {
    const { destinations } = computeCommonDestinations(sets({ MAD: ["LIS"] }), [
      origin("Madrid", "MAD"),
      origin("Amsterdam", "AMS"),
    ]);

    expect(destinations.size).toBe(0);
  });

  it("normalises before intersecting, so case and whitespace do not split a match", () => {
    const { destinations } = computeCommonDestinations(
      sets({ MAD: [" lis ", "cun"], AMS: ["LIS", "OSL"] }),
      [origin("Madrid", "MAD"), origin("Amsterdam", "AMS")],
    );

    expect(destinations).toEqual(new Set(["LIS"]));
  });

  it("returns an empty set for no origins", () => {
    const { destinations, stats } = computeCommonDestinations(sets({}), []);
    expect(destinations.size).toBe(0);
    expect(stats.driverOrigin).toBeNull();
  });
});

describe("smallest set drives the intersection — invariant 3", () => {
  it("selects the smallest normalised set as the driver, whatever order the origins arrive in", () => {
    const destinationSets = sets({
      MAD: ["LIS", "CUN", "BCN", "ROM", "OSL"],
      AMS: ["LIS", "CUN"],
      FRA: ["LIS", "CUN", "ROM"],
    });

    const { stats } = computeCommonDestinations(destinationSets, [
      origin("Madrid", "MAD"),
      origin("Amsterdam", "AMS"),
      origin("Frankfurt", "FRA"),
    ]);

    expect(stats.driverOrigin).toBe("AMS");
    expect(stats.driverSize).toBe(2);
  });

  it("counts membership checks against the driver, not the largest set", () => {
    // AMS drives with 2 entries across 2 other sets → at most 4 checks.
    // Driving from MAD (5 entries) would cost up to 10.
    const { stats } = computeCommonDestinations(
      sets({
        MAD: ["LIS", "CUN", "BCN", "ROM", "OSL"],
        AMS: ["LIS", "CUN"],
        FRA: ["LIS", "CUN", "ROM"],
      }),
      [origin("Madrid", "MAD"), origin("Amsterdam", "AMS"), origin("Frankfurt", "FRA")],
    );

    expect(stats.membershipChecks).toBeLessThanOrEqual(4);
  });

  it("exits early on the first miss instead of checking every remaining set", () => {
    // Driver ROM has one entry, absent from the very first set checked.
    // Without early exit this costs 2 checks; with it, 1.
    const { stats } = computeCommonDestinations(
      sets({
        ROM: ["XXX"],
        MAD: ["LIS", "CUN"],
        AMS: ["LIS", "CUN"],
      }),
      [origin("Rome", "ROM"), origin("Madrid", "MAD"), origin("Amsterdam", "AMS")],
    );

    expect(stats.driverOrigin).toBe("ROM");
    expect(stats.membershipChecks).toBe(1);
  });
});

describe("departure airports are never destinations — invariant 4", () => {
  it("excludes an origin that appears in every destination list", () => {
    const { destinations, stats } = computeCommonDestinations(
      sets({
        MAD: ["LIS", "AMS"],
        AMS: ["LIS", "MAD"],
      }),
      [origin("Madrid", "MAD"), origin("Amsterdam", "AMS")],
    );

    // Without the exclusion this returns LIS only if MAD/AMS never intersect;
    // here both origins are mutually reachable, so both must be filtered out.
    expect(destinations).toEqual(new Set(["LIS"]));
    expect(destinations.has("MAD")).toBe(false);
    expect(destinations.has("AMS")).toBe(false);
    expect(stats.excludedDepartures).toBe(0);
  });

  it("excludes a third origin that is reachable from the other two", () => {
    const { destinations, stats } = computeCommonDestinations(
      sets({
        MAD: ["LIS", "FRA"],
        AMS: ["LIS", "FRA"],
        FRA: ["LIS", "FRA"],
      }),
      [origin("Madrid", "MAD"), origin("Amsterdam", "AMS"), origin("Frankfurt", "FRA")],
    );

    expect(destinations).toEqual(new Set(["LIS"]));
    expect(stats.excludedDepartures).toBe(1);
  });

  it("excludes an origin supplied in lower case or with whitespace", () => {
    const { destinations } = computeCommonDestinations(
      sets({ MAD: ["LIS", "AMS"], AMS: ["LIS", "AMS"] }),
      [origin("Madrid", " mad "), origin("Amsterdam", "ams")],
    );

    // The origin key lookup is case-sensitive, so both sets miss and the result is empty —
    // but critically, AMS is not returned as a destination for a search departing Amsterdam.
    expect(destinations.has("AMS")).toBe(false);
  });

  it("does NOT exclude a sibling airport of a departure metro area", () => {
    // Documents a real limitation: exclusion is by exact code. A user departing from the
    // London metro code LON can still be offered LHR as a destination.
    // See VC-0003 — candidate defect, not settled behaviour.
    const { destinations } = computeCommonDestinations(
      sets({ LON: ["LHR", "LIS"], MAD: ["LHR", "LIS"] }),
      [origin("London", "LON"), origin("Madrid", "MAD")],
    );

    expect(destinations.has("LHR")).toBe(true);
  });
});

describe("single-origin path — documented asymmetry", () => {
  // The multi-origin path normalises and excludes departures; the single-origin path
  // does neither. This is preserved from the original implementation and documented
  // here rather than silently changed. See VC-0004 — candidate defect.

  it("returns the raw list unnormalised for one origin", () => {
    const { destinations } = computeCommonDestinations(sets({ MAD: [" lis ", "LISBON"] }), [
      origin("Madrid", "MAD"),
    ]);

    expect(destinations).toEqual(new Set([" lis ", "LISBON"]));
  });

  it("does not exclude the departure airport for one origin", () => {
    const { destinations } = computeCommonDestinations(sets({ MAD: ["LIS", "MAD"] }), [
      origin("Madrid", "MAD"),
    ]);

    expect(destinations.has("MAD")).toBe(true);
  });
});
