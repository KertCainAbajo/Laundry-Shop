/**
 * Backup provider: FOSSGIS OSRM servers at routing.openstreetmap.de (no key, fair use only).
 * Each profile has its own server; the URL "profile" segment is always "driving".
 */
import type { LngLatTuple, RouteRequest, RouteResult, RouteStep, TravelMode } from "@/types";
import { RoutingError, type RoutingProvider } from "./types";

export const OSRM_BASE: Record<TravelMode, string> = {
  walk: "https://routing.openstreetmap.de/routed-foot/route/v1/driving",
  drive: "https://routing.openstreetmap.de/routed-car/route/v1/driving",
};

interface OsrmStep {
  distance: number;
  duration: number;
  name: string;
  maneuver: { type: string; modifier?: string; location: [number, number]; bearing_after?: number };
}

export interface OsrmResponse {
  code: string;
  message?: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: { coordinates: number[][] };
    legs: Array<{ steps: OsrmStep[] }>;
  }>;
}

function osrmInstruction(s: OsrmStep): string {
  const { type, modifier } = s.maneuver;
  const onto = s.name ? ` onto ${s.name}` : "";
  const on = s.name ? ` on ${s.name}` : "";
  switch (type) {
    case "depart":
      return `Head ${s.maneuver.bearing_after != null ? compass(s.maneuver.bearing_after) : "out"}${on}`;
    case "arrive":
      return "Arrive at your destination";
    case "roundabout":
    case "rotary":
      return `Enter the roundabout${onto}`;
    case "continue":
    case "new name":
      return `Continue${modifier && modifier !== "straight" ? ` ${modifier}` : ""}${onto || on}`;
    default:
      if (modifier === "straight") return `Go straight${onto}`;
      if (modifier === "uturn") return `Make a U-turn${onto}`;
      return `Turn ${modifier ?? ""}${onto}`.replace(/\s+/g, " ").trim();
  }
}

const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
function compass(bearing: number): string {
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

function nearestIndex(coords: LngLatTuple[], p: [number, number], from: number): number {
  let best = from;
  let bestD = Infinity;
  for (let i = from; i < coords.length; i++) {
    const d = (coords[i][0] - p[0]) ** 2 + (coords[i][1] - p[1]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
      if (d === 0) break;
    }
  }
  return best;
}

export function mapOsrmResponse(json: OsrmResponse, mode: TravelMode): RouteResult {
  const route = json.routes?.[0];
  if (json.code !== "Ok" || !route) {
    throw new RoutingError("no_route", json.message ?? "No route found between these points.", 404);
  }
  const coordinates = route.geometry.coordinates.map((c) => [c[0], c[1]] as LngLatTuple);
  let cursor = 0;
  const steps: RouteStep[] = route.legs.flatMap((leg) =>
    leg.steps.map((s) => {
      cursor = nearestIndex(coordinates, s.maneuver.location, cursor);
      return {
        instruction: osrmInstruction(s),
        distance_m: s.distance,
        duration_s: s.duration,
        location: coordinates[cursor],
        wayPointIndex: cursor,
        name: s.name || null,
        isArrival: s.maneuver.type === "arrive",
      };
    }),
  );
  return { mode, distance_m: route.distance, duration_s: route.duration, coordinates, steps, provider: "osrm" };
}

export function createOsrmProvider(fetchImpl: typeof fetch = fetch): RoutingProvider {
  return {
    name: "osrm",
    async getRoute(req: RouteRequest, signal?: AbortSignal): Promise<RouteResult> {
      const coords = `${req.origin.lng},${req.origin.lat};${req.destination.lng},${req.destination.lat}`;
      const url = `${OSRM_BASE[req.mode]}/${coords}?overview=full&geometries=geojson&steps=true`;
      const res = await fetchImpl(url, { signal, cache: "no-store" });
      const body = (await res.json().catch(() => null)) as OsrmResponse | null;
      if (res.status === 429) {
        throw new RoutingError("quota_exceeded", "The backup directions server is busy. Try again later.", 429);
      }
      if (!body) throw new RoutingError("upstream_error", `Directions service error (${res.status}).`, 502);
      return mapOsrmResponse(body, req.mode);
    },
  };
}
