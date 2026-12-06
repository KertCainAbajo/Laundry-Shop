/**
 * Geometry helpers for directions and live navigation. Coordinates on routes are GeoJSON
 * [lng, lat]; points are { lat, lng }. Distances are metres. Pure functions, no DOM.
 */
import type { LatLng, LngLatTuple, RouteStep } from "@/types";
import {
  ARRIVAL_THRESHOLD_M,
  OFF_ROUTE_THRESHOLD_M,
  REROUTE_MIN_INTERVAL_MS,
} from "./config";

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance between two points (haversine). */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const tupleToLatLng = ([lng, lat]: LngLatTuple): LatLng => ({ lat, lng });
export const latLngToTuple = ({ lat, lng }: LatLng): LngLatTuple => [lng, lat];

/** Total length of a line. */
export function lineLength(coords: LngLatTuple[]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) total += haversine(tupleToLatLng(coords[i - 1]), tupleToLatLng(coords[i]));
  return total;
}

export interface RouteProjection {
  /** Shortest distance from the point to the route. */
  distance: number;
  /** Index of the segment start (coords[i] → coords[i+1]). */
  segmentIndex: number;
  /** Fraction along that segment, 0..1. */
  t: number;
  /** Metres from the route start to the projected point. */
  along: number;
  /** The closest point on the route. */
  point: LngLatTuple;
}

/**
 * Project a point onto a route. Uses a local equirectangular projection per segment, which is
 * accurate to well under a metre at city scale.
 */
export function projectOntoRoute(p: LatLng, coords: LngLatTuple[]): RouteProjection | null {
  if (coords.length === 0) return null;
  if (coords.length === 1) {
    return { distance: haversine(p, tupleToLatLng(coords[0])), segmentIndex: 0, t: 0, along: 0, point: coords[0] };
  }
  const kx = Math.cos(toRad(p.lat)) * ((Math.PI * EARTH_RADIUS_M) / 180);
  const ky = (Math.PI * EARTH_RADIUS_M) / 180;

  let best: RouteProjection | null = null;
  let walked = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const [ax, ay] = coords[i];
    const [bx, by] = coords[i + 1];
    const dx = (bx - ax) * kx;
    const dy = (by - ay) * ky;
    const px = (p.lng - ax) * kx;
    const py = (p.lat - ay) * ky;
    const segLen2 = dx * dx + dy * dy;
    const t = segLen2 === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / segLen2));
    const cx = dx * t - px;
    const cy = dy * t - py;
    const dist = Math.sqrt(cx * cx + cy * cy);
    const segLen = Math.sqrt(segLen2);
    if (!best || dist < best.distance) {
      best = {
        distance: dist,
        segmentIndex: i,
        t,
        along: walked + segLen * t,
        point: [ax + (bx - ax) * t, ay + (by - ay) * t],
      };
    }
    walked += segLen;
  }
  return best;
}

/** Shortest distance from a point to the route line. */
export function distanceToRoute(p: LatLng, coords: LngLatTuple[]): number {
  return projectOntoRoute(p, coords)?.distance ?? Infinity;
}

/**
 * Off-route check. GPS accuracy is taken into account so a single noisy fix with a large
 * accuracy circle does not trigger a re-route.
 */
export function isOffRoute(
  p: LatLng,
  coords: LngLatTuple[],
  threshold = OFF_ROUTE_THRESHOLD_M,
  accuracy = 0,
): boolean {
  if (coords.length < 2) return false;
  return distanceToRoute(p, coords) > threshold + Math.min(Math.max(accuracy, 0), 50);
}

/** Arrival check: within ~30 m of the destination. */
export function hasArrived(p: LatLng, destination: LatLng, threshold = ARRIVAL_THRESHOLD_M): boolean {
  return haversine(p, destination) <= threshold;
}

/** Re-route at most once per interval. */
export function canReroute(lastRerouteAt: number | null, now: number, minInterval = REROUTE_MIN_INTERVAL_MS): boolean {
  return lastRerouteAt == null || now - lastRerouteAt >= minInterval;
}

/** Split the route at a projection: the walked part (gray) and what's left (blue). */
export function splitRoute(coords: LngLatTuple[], proj: RouteProjection): { walked: LngLatTuple[]; remaining: LngLatTuple[] } {
  const i = proj.segmentIndex;
  return {
    walked: [...coords.slice(0, i + 1), proj.point],
    remaining: [proj.point, ...coords.slice(i + 1)],
  };
}

/** Metres from the route start to each step's manoeuvre point. */
export function stepOffsets(coords: LngLatTuple[], steps: RouteStep[]): number[] {
  const cumulative: number[] = [0];
  for (let i = 1; i < coords.length; i++) {
    cumulative.push(cumulative[i - 1] + haversine(tupleToLatLng(coords[i - 1]), tupleToLatLng(coords[i])));
  }
  return steps.map((s) => {
    const idx = Math.max(0, Math.min(coords.length - 1, s.wayPointIndex));
    return cumulative[idx] ?? 0;
  });
}

export interface NavProgress {
  projection: RouteProjection;
  /** Distance left along the route. */
  remainingDistance: number;
  /** Time left, scaled from the route's total duration. */
  remainingDuration: number;
  /** Index of the next manoeuvre, or -1 when none is left. */
  nextStepIndex: number;
  /** Distance to that manoeuvre. */
  distanceToNextStep: number;
}

/** Where the user is along the route and what comes next. */
export function navigationProgress(
  p: LatLng,
  coords: LngLatTuple[],
  steps: RouteStep[],
  totalDistance: number,
  totalDuration: number,
  offsets: number[] = stepOffsets(coords, steps),
): NavProgress | null {
  const projection = projectOntoRoute(p, coords);
  if (!projection) return null;
  const length = lineLength(coords) || totalDistance || 1;
  const remainingDistance = Math.max(0, length - projection.along);
  const remainingDuration = totalDuration * (remainingDistance / length);

  // The next manoeuvre is the first step whose point is ahead of us (5 m tolerance), skipping step 0 ("Head …").
  let nextStepIndex = -1;
  for (let i = 1; i < steps.length; i++) {
    if (offsets[i] > projection.along + 5) {
      nextStepIndex = i;
      break;
    }
  }
  const distanceToNextStep = nextStepIndex === -1 ? remainingDistance : offsets[nextStepIndex] - projection.along;
  return { projection, remainingDistance, remainingDuration, nextStepIndex, distanceToNextStep };
}

/** Move `distance` metres along a line from its start (used by the dev "simulate walking" toggle). */
export function pointAlong(coords: LngLatTuple[], distance: number): LngLatTuple {
  if (coords.length === 0) throw new Error("empty line");
  let remaining = Math.max(0, distance);
  for (let i = 1; i < coords.length; i++) {
    const a = coords[i - 1];
    const b = coords[i];
    const seg = haversine(tupleToLatLng(a), tupleToLatLng(b));
    if (remaining <= seg) {
      const t = seg === 0 ? 0 : remaining / seg;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    remaining -= seg;
  }
  return coords[coords.length - 1];
}

/** Initial bearing from a to b, degrees clockwise from north. */
export function bearing(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** [[minLng, minLat], [maxLng, maxLat]] */
export function boundsOf(coords: LngLatTuple[]): [LngLatTuple, LngLatTuple] {
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }
  return [[minLng, minLat], [maxLng, maxLat]];
}
