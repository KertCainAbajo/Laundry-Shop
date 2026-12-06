/**
 * POST /api/route  { origin: {lat,lng}, destination: {lat,lng}, mode: 'walk' | 'drive' }
 * → RouteApiResponse. Calls the routing provider (OpenRouteService by default) with the
 * server-only key. Rate-limited per IP and cached briefly to stay inside the free daily quota.
 */
import type { RouteApiResponse, RouteErrorCode, RouteRequest, RouteResult } from "@/types";
import { createRateLimiter } from "@/lib/rate-limit";
import { getRoutingProvider, RoutingError } from "@/lib/routing";
import { parseRouteRequest } from "@/lib/routing/validate";

// 30 route requests per IP per 10 minutes. Live mode re-routes at most every 30 s.
const limiter = createRateLimiter(30, 10 * 60_000);

// Small server cache: same rounded origin (~11 m) + destination + mode within 10 min.
const CACHE_TTL_MS = 10 * 60_000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; route: RouteResult }>();

function cacheKey(r: RouteRequest): string {
  const f = (n: number) => n.toFixed(4);
  return `${r.mode}:${f(r.origin.lat)},${f(r.origin.lng)}:${f(r.destination.lat)},${f(r.destination.lng)}`;
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

function fail(code: RouteErrorCode, message: string, status: number, headers?: HeadersInit) {
  return Response.json({ ok: false, error: { code, message } } satisfies RouteApiResponse, { status, headers });
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = parseRouteRequest(body);
  if (!parsed.ok) return fail("invalid_request", parsed.message, 400);
  const req = parsed.value;

  const key = cacheKey(req);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return Response.json({ ok: true, route: hit.route } satisfies RouteApiResponse);
  }

  const rl = limiter.check(clientIp(request));
  if (!rl.allowed) {
    return fail(
      "rate_limited",
      `Too many direction requests. Please wait ${rl.retryAfterS} s.`,
      429,
      { "Retry-After": String(rl.retryAfterS) },
    );
  }

  try {
    const provider = getRoutingProvider();
    const route = await provider.getRoute(req, AbortSignal.timeout(12_000));
    cache.set(key, { at: Date.now(), route });
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
    return Response.json({ ok: true, route } satisfies RouteApiResponse);
  } catch (e) {
    if (e instanceof RoutingError) return fail(e.code, e.message, e.status);
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return fail(
      "upstream_error",
      timedOut ? "The directions service took too long to answer." : "Could not reach the directions service.",
      502,
    );
  }
}
