import type { LatLng, LngLatTuple } from "./geo";

export type TravelMode = "walk" | "drive";

export interface RouteRequest {
  origin: LatLng;
  destination: LatLng;
  mode: TravelMode;
}

export interface RouteStep {
  instruction: string;
  distance_m: number;
  duration_s: number;
  /** Where the manoeuvre happens, [lng, lat]. */
  location: LngLatTuple;
  /** Index into RouteResult.coordinates where this step starts. */
  wayPointIndex: number;
  /** Street name, when known. */
  name: string | null;
  /** True for the final "arrive" step. */
  isArrival: boolean;
}

export type RoutingProviderName = "openrouteservice" | "osrm";

export interface RouteResult {
  mode: TravelMode;
  distance_m: number;
  duration_s: number;
  /** Route line, [lng, lat] pairs. */
  coordinates: LngLatTuple[];
  steps: RouteStep[];
  provider: RoutingProviderName;
}

export type RouteErrorCode =
  | "invalid_request"
  | "missing_key"
  | "rate_limited"
  | "quota_exceeded"
  | "no_route"
  | "upstream_error";

export type RouteApiResponse =
  | { ok: true; route: RouteResult }
  | { ok: false; error: { code: RouteErrorCode; message: string } };
