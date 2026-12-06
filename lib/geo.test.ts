import { describe, expect, it } from "vitest";
import type { LngLatTuple, RouteStep } from "@/types";
import {
  canReroute,
  distanceToRoute,
  hasArrived,
  haversine,
  isOffRoute,
  lineLength,
  navigationProgress,
  pointAlong,
  splitRoute,
  projectOntoRoute,
} from "./geo";

// An L-shaped route in Manila: ~440 m east, then ~330 m north.
const A: LngLatTuple = [120.98, 14.6];
const B: LngLatTuple = [120.984, 14.6];
const C: LngLatTuple = [120.984, 14.603];
const route: LngLatTuple[] = [A, B, C];

const offsetNorth = (p: LngLatTuple, m: number) => ({ lng: p[0], lat: p[1] + m / 111_195 });

describe("haversine", () => {
  it("measures ~111 km per degree of latitude", () => {
    expect(haversine({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111_195, -1);
  });
  it("is zero for the same point", () => {
    expect(haversine({ lat: 14.6, lng: 121 }, { lat: 14.6, lng: 121 })).toBe(0);
  });
});

describe("route distance", () => {
  it("is ~0 for a point on the route", () => {
    expect(distanceToRoute({ lng: 120.982, lat: 14.6 }, route)).toBeLessThan(0.5);
  });
  it("measures perpendicular distance from a segment", () => {
    const d = distanceToRoute(offsetNorth([120.982, 14.6], 40), route);
    expect(d).toBeGreaterThan(39);
    expect(d).toBeLessThan(41);
  });
  it("reports progress along the route", () => {
    const len = lineLength(route);
    const proj = projectOntoRoute({ lng: 120.984, lat: 14.6015 }, route)!;
    expect(proj.segmentIndex).toBe(1);
    expect(proj.along).toBeGreaterThan(len * 0.7);
    expect(proj.along).toBeLessThan(len);
  });
});

describe("isOffRoute", () => {
  it("is false within 50 m", () => {
    expect(isOffRoute(offsetNorth([120.982, 14.6], 30), route)).toBe(false);
  });
  it("is true beyond 50 m", () => {
    expect(isOffRoute(offsetNorth([120.982, 14.6], 80), route)).toBe(true);
  });
  it("allows extra slack for poor GPS accuracy", () => {
    expect(isOffRoute(offsetNorth([120.982, 14.6], 70), route, 50, 40)).toBe(false);
  });
  it("is false without a route", () => {
    expect(isOffRoute({ lat: 0, lng: 0 }, [])).toBe(false);
  });
});

describe("hasArrived", () => {
  const shop = { lng: C[0], lat: C[1] };
  it("is true within 30 m", () => {
    expect(hasArrived(offsetNorth(C, 25), shop)).toBe(true);
  });
  it("is false beyond 30 m", () => {
    expect(hasArrived(offsetNorth(C, 45), shop)).toBe(false);
  });
});

describe("canReroute", () => {
  it("allows the first re-route", () => expect(canReroute(null, 1000)).toBe(true));
  it("waits 30 s between re-routes", () => {
    expect(canReroute(0, 29_999)).toBe(false);
    expect(canReroute(0, 30_000)).toBe(true);
  });
});

describe("navigation progress", () => {
  const steps: RouteStep[] = [
    { instruction: "Head east", distance_m: 430, duration_s: 310, location: A, wayPointIndex: 0, name: null, isArrival: false },
    { instruction: "Turn left", distance_m: 333, duration_s: 240, location: B, wayPointIndex: 1, name: null, isArrival: false },
    { instruction: "Arrive", distance_m: 0, duration_s: 0, location: C, wayPointIndex: 2, name: null, isArrival: true },
  ];
  const len = lineLength(route);

  it("points at the next turn and scales remaining time", () => {
    const p = navigationProgress({ lng: 120.982, lat: 14.6 }, route, steps, len, 550)!;
    expect(p.nextStepIndex).toBe(1);
    expect(p.distanceToNextStep).toBeGreaterThan(200);
    expect(p.distanceToNextStep).toBeLessThan(230);
    expect(p.remainingDuration).toBeLessThan(550);
    expect(p.remainingDistance).toBeCloseTo(len - p.projection.along, 5);
  });

  it("splits walked and remaining parts", () => {
    const proj = projectOntoRoute({ lng: 120.984, lat: 14.601 }, route)!;
    const { walked, remaining } = splitRoute(route, proj);
    expect(walked[0]).toEqual(A);
    expect(remaining[remaining.length - 1]).toEqual(C);
    expect(lineLength(walked) + lineLength(remaining)).toBeCloseTo(len, 3);
  });

  it("moves a point along the route", () => {
    const p = pointAlong(route, len / 2);
    expect(distanceToRoute({ lng: p[0], lat: p[1] }, route)).toBeLessThan(0.5);
    expect(pointAlong(route, len * 2)).toEqual(C);
  });
});
