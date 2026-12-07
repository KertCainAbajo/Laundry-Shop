import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, directionsHref, parseDirections, parseFilters, writeDirections, writeFilters } from "./url-state";

describe("filters in the URL", () => {
  it("parses defaults from an empty query", () => {
    expect(parseFilters(new URLSearchParams())).toEqual(DEFAULT_FILTERS);
  });
  it("round-trips", () => {
    const f = { ...DEFAULT_FILTERS, q: "bubbles", openNow: true, under30: true, maxPerKg: 28, radius: 3000 as const };
    const sp = writeFilters(new URLSearchParams("directions=abc&mode=walk"), f);
    expect(sp.toString()).toBe("directions=abc&mode=walk&q=bubbles&open=1&u30=1&maxkg=28&r=3000");
    expect(parseFilters(sp)).toEqual(f);
  });
  it("ignores bad values", () => {
    const f = parseFilters(new URLSearchParams("r=1234&maxkg=-5&open=yes"));
    expect(f.radius).toBe(20000);
    expect(f.maxPerKg).toBeNull();
    expect(f.openNow).toBe(false);
  });
});

describe("directions in the URL", () => {
  it("parses directions with walk as default", () => {
    expect(parseDirections(new URLSearchParams("directions=s1"))).toEqual({ shopId: "s1", mode: "walk" });
    expect(parseDirections(new URLSearchParams("directions=s1&mode=drive"))).toEqual({ shopId: "s1", mode: "drive" });
    expect(parseDirections(new URLSearchParams("q=x"))).toBeNull();
  });
  it("writes and clears", () => {
    const sp = writeDirections(new URLSearchParams("open=1"), { shopId: "s1", mode: "drive" });
    expect(sp.toString()).toBe("open=1&directions=s1&mode=drive");
    expect(writeDirections(sp, null).toString()).toBe("open=1");
  });
  it("builds a share link", () => {
    expect(directionsHref("s 1")).toBe("/?directions=s%201&mode=walk");
  });
});

describe("at= search point", async () => {
  const { parseAt, atHref } = await import("./url-state");
  it("round-trips", () => {
    expect(parseAt(new URLSearchParams(atHref({ lat: 14.6042, lng: 120.988 }).slice(2)))).toEqual({ lat: 14.6042, lng: 120.988 });
  });
  it("rejects junk", () => {
    expect(parseAt(new URLSearchParams("at=foo"))).toBeNull();
    expect(parseAt(new URLSearchParams("at=95,10"))).toBeNull();
  });
});
