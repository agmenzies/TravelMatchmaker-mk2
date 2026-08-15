import { describe, it, expect } from "vitest";
import { generateShareToken, MAX_PREFIX_LENGTH } from "./share-token";

describe("generateShareToken", () => {
  it("produces a prefixed base64url token", () => {
    expect(generateShareToken("itinerary")).toMatch(/^itinerary-[A-Za-z0-9_-]{22}$/);
  });

  it("fits the varchar(50) share_code column", () => {
    expect(generateShareToken("itinerary").length).toBeLessThanOrEqual(50);
    expect(generateShareToken("a".repeat(MAX_PREFIX_LENGTH)).length).toBeLessThanOrEqual(50);
  });

  it("rejects a prefix that would overflow the column", () => {
    expect(() => generateShareToken("a".repeat(MAX_PREFIX_LENGTH + 1))).toThrow(/varchar\(50\)/);
  });

  it("rejects a prefix that is not a safe URL slug", () => {
    expect(() => generateShareToken("Itinerary")).toThrow(/Invalid share token prefix/);
    expect(() => generateShareToken("my itinerary")).toThrow(/Invalid share token prefix/);
    expect(() => generateShareToken("")).toThrow(/Invalid share token prefix/);
  });

  it("does not repeat across a large sample", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20_000; i++) seen.add(generateShareToken("itinerary"));
    expect(seen.size).toBe(20_000);
  });

  it("carries no timestamp — two tokens minted together share no prefix beyond the label", () => {
    // The old generator embedded Date.now(), so tokens minted in the same millisecond
    // shared a 23-character prefix and leaked creation time.
    const [a, b] = [generateShareToken("itinerary"), generateShareToken("itinerary")];
    const randomA = a.slice("itinerary-".length);
    const randomB = b.slice("itinerary-".length);
    expect(randomA[0] === randomB[0] && randomA[1] === randomB[1] && randomA[2] === randomB[2]).toBe(
      false,
    );
  });

  it("uses the full base64url alphabet rather than base36", () => {
    // Math.random().toString(36) can only emit [0-9a-z]. Seeing any uppercase letter,
    // '-' or '_' across a sample proves the source is not that.
    const sample = Array.from({ length: 200 }, () => generateShareToken("itinerary")).join("");
    expect(/[A-Z]/.test(sample)).toBe(true);
  });
});
