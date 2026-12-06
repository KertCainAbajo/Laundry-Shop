import type { LatLng, RouteRequest } from "@/types";

/** Longest route we ask for (straight-line). Keeps requests inside ORS free-plan limits. */
export const MAX_ROUTE_DISTANCE_KM = 100;

function point(v: unknown): LatLng | null {
  if (!v || typeof v !== "object") return null;
  const { lat, lng } = v as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export type ParseResult = { ok: true; value: RouteRequest } | { ok: false; message: string };

export function parseRouteRequest(body: unknown): ParseResult {
  if (!body || typeof body !== "object") return { ok: false, message: "Body must be a JSON object." };
  const b = body as Record<string, unknown>;
  const origin = point(b.origin);
  if (!origin) return { ok: false, message: "origin must be { lat, lng } with valid numbers." };
  const destination = point(b.destination);
  if (!destination) return { ok: false, message: "destination must be { lat, lng } with valid numbers." };
  const mode = b.mode ?? "walk";
  if (mode !== "walk" && mode !== "drive") return { ok: false, message: "mode must be 'walk' or 'drive'." };
  // Rough distance check (equirectangular) to reject absurd requests early.
  const kx = 111.32 * Math.cos((origin.lat * Math.PI) / 180);
  const dKm = Math.hypot((destination.lng - origin.lng) * kx, (destination.lat - origin.lat) * 110.57);
  if (dKm > MAX_ROUTE_DISTANCE_KM) {
    return { ok: false, message: `Destination is too far (over ${MAX_ROUTE_DISTANCE_KM} km).` };
  }
  return { ok: true, value: { origin, destination, mode } };
}
