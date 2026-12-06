import { describe, expect, it } from "vitest";
import { mapOrsError, mapOrsResponse } from "./ors";
import { orsSample } from "./fixtures";
import { mapOsrmResponse, type OsrmResponse } from "./osrm";
import { parseRouteRequest } from "./validate";
import { createRateLimiter } from "@/lib/rate-limit";
import { googleMapsDirectionsUrl } from "@/lib/routes";

describe("mapOrsResponse", () => {
  const r = mapOrsResponse(orsSample, "walk");

  it("returns totals", () => {
    expect(r.distance_m).toBe(763.4);
    expect(r.duration_s).toBe(549.6);
    expect(r.mode).toBe("walk");
    expect(r.provider).toBe("openrouteservice");
  });
  it("returns [lng, lat] coordinates without elevation", () => {
    expect(r.coordinates).toHaveLength(4);
    expect(r.coordinates[0]).toEqual([120.98, 14.6]);
  });
  it("maps steps with way point locations", () => {
    expect(r.steps.map((s) => s.instruction)).toEqual([
      "Head east on Dapitan Street",
      "Turn left onto P. Noval Street",
      "Arrive at P. Noval Street, on the left",
    ]);
    expect(r.steps[1]).toMatchObject({
      distance_m: 333.3,
      duration_s: 239.9,
      wayPointIndex: 2,
      location: [120.984, 14.6],
      name: "P. Noval Street",
      isArrival: false,
    });
    expect(r.steps[2]).toMatchObject({ isArrival: true, name: null, wayPointIndex: 3 });
  });
  it("sums segments when ORS omits the summary", () => {
    const noSummary = structuredClone(orsSample);
    noSummary.features![0].properties.summary = {};
    expect(mapOrsResponse(noSummary, "drive").distance_m).toBe(763.4);
  });
  it("throws no_route for an empty response", () => {
    expect(() => mapOrsResponse({ features: [] }, "walk")).toThrow(/No route/);
  });
});

describe("mapOrsError", () => {
  it("maps 429 to the daily limit message", () => {
    const e = mapOrsError(429, { error: "Quota exceeded" });
    expect(e.code).toBe("quota_exceeded");
    expect(e.message).toMatch(/daily directions limit/);
  });
  it("maps a bad key", () => expect(mapOrsError(403, null).code).toBe("missing_key"));
  it("maps unroutable points", () =>
    expect(mapOrsError(404, { error: { code: 2010, message: "Could not find routable point" } }).code).toBe("no_route"));
  it("maps anything else to upstream_error", () => expect(mapOrsError(500, null).code).toBe("upstream_error"));
});

describe("mapOsrmResponse", () => {
  const sample: OsrmResponse = {
    code: "Ok",
    routes: [
      {
        distance: 760,
        duration: 545,
        geometry: { coordinates: [[120.98, 14.6], [120.982, 14.6], [120.984, 14.6], [120.984, 14.603]] },
        legs: [
          {
            steps: [
              { distance: 430, duration: 310, name: "Dapitan Street", maneuver: { type: "depart", modifier: "left", bearing_after: 88, location: [120.98, 14.6] } },
              { distance: 330, duration: 235, name: "P. Noval Street", maneuver: { type: "turn", modifier: "left", location: [120.984, 14.6] } },
              { distance: 0, duration: 0, name: "", maneuver: { type: "arrive", location: [120.984, 14.603] } },
            ],
          },
        ],
      },
    ],
  };
  it("maps OSRM to the same shape", () => {
    const r = mapOsrmResponse(sample, "walk");
    expect(r.provider).toBe("osrm");
    expect(r.steps.map((s) => s.instruction)).toEqual([
      "Head east on Dapitan Street",
      "Turn left onto P. Noval Street",
      "Arrive at your destination",
    ]);
    expect(r.steps.map((s) => s.wayPointIndex)).toEqual([0, 2, 3]);
    expect(r.steps[2].isArrival).toBe(true);
  });
  it("throws when OSRM finds no route", () => {
    expect(() => mapOsrmResponse({ code: "NoRoute", message: "Impossible route" }, "drive")).toThrow("Impossible route");
  });
});

describe("parseRouteRequest", () => {
  const ok = { origin: { lat: 14.6, lng: 120.98 }, destination: { lat: 14.603, lng: 120.984 }, mode: "drive" };
  it("accepts a valid body", () => {
    expect(parseRouteRequest(ok)).toEqual({ ok: true, value: ok });
  });
  it("defaults mode to walk", () => {
    const r = parseRouteRequest({ origin: ok.origin, destination: ok.destination });
    expect(r.ok && r.value.mode).toBe("walk");
  });
  it.each([
    [null],
    [{}],
    [{ ...ok, origin: { lat: "14", lng: 120 } }],
    [{ ...ok, destination: { lat: 95, lng: 120 } }],
    [{ ...ok, mode: "bike" }],
    [{ ...ok, destination: { lat: 10.3, lng: 123.9 } }], // Cebu: too far
  ])("rejects %j", (body) => {
    expect(parseRouteRequest(body).ok).toBe(false);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit, then blocks until the window passes", () => {
    const rl = createRateLimiter(2, 1000);
    expect(rl.check("ip", 0).allowed).toBe(true);
    expect(rl.check("ip", 10).allowed).toBe(true);
    const blocked = rl.check("ip", 20);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterS).toBe(1);
    expect(rl.check("other", 20).allowed).toBe(true);
    expect(rl.check("ip", 1001).allowed).toBe(true);
  });
});

describe("googleMapsDirectionsUrl", () => {
  it("builds a plain directions link", () => {
    expect(googleMapsDirectionsUrl({ lat: 14.6, lng: 120.98 }, "walk")).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=14.6,120.98&travelmode=walking",
    );
    expect(googleMapsDirectionsUrl({ lat: 14.6, lng: 120.98 }, "drive")).toContain("travelmode=driving");
  });
});
