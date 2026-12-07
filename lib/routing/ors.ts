/** OpenRouteService Directions v2 (GeoJSON). https://openrouteservice.org/dev/#/api-docs/v2/directions */
import type { LngLatTuple, RouteRequest, RouteResult, RouteStep, TravelMode } from "@/types";
import { RoutingError, type RoutingProvider } from "./types";

// api.openrouteservice.org was shut down in Nov 2026 (HTTP 410) in favour of api.heigit.org.
// Existing ORS keys work on the new host.
export const ORS_BASE_URL = "https://api.heigit.org/openrouteservice/v2/directions";
export const ORS_PROFILE: Record<TravelMode, string> = { walk: "foot-walking", drive: "driving-car" };

/** ORS instruction type 10 = arrive at destination. */
const ORS_ARRIVE = 10;

export interface OrsStep {
  distance: number;
  duration: number;
  type: number;
  instruction: string;
  name?: string;
  way_points: [number, number];
}

export interface OrsGeoJson {
  features?: Array<{
    geometry: { type: "LineString"; coordinates: number[][] };
    properties: {
      summary?: { distance?: number; duration?: number };
      segments?: Array<{ distance?: number; duration?: number; steps?: OrsStep[] }>;
    };
  }>;
}

/** Map an ORS GeoJSON response to our RouteResult. Pure; unit-tested. */
export function mapOrsResponse(json: OrsGeoJson, mode: TravelMode): RouteResult {
  const feature = json.features?.[0];
  if (!feature || feature.geometry?.type !== "LineString") {
    throw new RoutingError("no_route", "No route found between these points.", 404);
  }
  const coordinates = feature.geometry.coordinates.map((c) => [c[0], c[1]] as LngLatTuple);
  const segments = feature.properties.segments ?? [];
  const steps: RouteStep[] = segments.flatMap((seg) =>
    (seg.steps ?? []).map((s) => {
      const idx = Math.min(Math.max(s.way_points?.[0] ?? 0, 0), coordinates.length - 1);
      const name = s.name && s.name !== "-" ? s.name : null;
      return {
        instruction: s.instruction,
        distance_m: s.distance ?? 0,
        duration_s: s.duration ?? 0,
        location: coordinates[idx],
        wayPointIndex: idx,
        name,
        isArrival: s.type === ORS_ARRIVE,
      };
    }),
  );
  // ORS omits summary fields when they are 0 (e.g. origin == destination).
  const summary = feature.properties.summary ?? {};
  return {
    mode,
    distance_m: summary.distance ?? segments.reduce((t, s) => t + (s.distance ?? 0), 0),
    duration_s: summary.duration ?? segments.reduce((t, s) => t + (s.duration ?? 0), 0),
    coordinates,
    steps,
    provider: "openrouteservice",
  };
}

/** Turn an ORS HTTP error into a RoutingError with a clear message. */
export function mapOrsError(status: number, body: unknown): RoutingError {
  const err = (body as { error?: { code?: number; message?: string } | string })?.error;
  const code = typeof err === "object" ? err?.code : undefined;
  const msg = typeof err === "object" ? err?.message : typeof err === "string" ? err : undefined;
  if (status === 429) {
    return new RoutingError(
      "quota_exceeded",
      "The free daily directions limit has been reached. Try again later or use “Open in Google Maps”.",
      429,
    );
  }
  if (status === 401 || status === 403) {
    return new RoutingError("missing_key", "The OpenRouteService key is invalid or not allowed.", 502);
  }
  // 2009 route not found, 2010 point not routable, 2004 distance limit exceeded.
  if (code === 2009 || code === 2010 || code === 2004) {
    return new RoutingError("no_route", msg ?? "No route found between these points.", 404);
  }
  return new RoutingError("upstream_error", msg ?? `Directions service error (${status}).`, 502);
}

export function createOrsProvider(apiKey: string, fetchImpl: typeof fetch = fetch): RoutingProvider {
  return {
    name: "openrouteservice",
    async getRoute(req: RouteRequest, signal?: AbortSignal): Promise<RouteResult> {
      const res = await fetchImpl(`${ORS_BASE_URL}/${ORS_PROFILE[req.mode]}/geojson`, {
        method: "POST",
        headers: {
          Authorization: apiKey,
          "Content-Type": "application/json",
          Accept: "application/geo+json, application/json",
        },
        body: JSON.stringify({
          coordinates: [
            [req.origin.lng, req.origin.lat],
            [req.destination.lng, req.destination.lat],
          ],
          instructions: true,
          language: "en",
          units: "m",
        }),
        signal,
        cache: "no-store",
      });
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) throw mapOrsError(res.status, body);
      return mapOrsResponse(body as OrsGeoJson, req.mode);
    },
  };
}
