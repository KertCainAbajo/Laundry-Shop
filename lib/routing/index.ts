import "server-only";

import { createOrsProvider } from "./ors";
import { createOsrmProvider } from "./osrm";
import { RoutingError, type RoutingProvider } from "./types";

export { RoutingError } from "./types";
export type { RoutingProvider } from "./types";

/**
 * Pick the routing provider from server env. ORS_API_KEY is read only here (server code);
 * it has no NEXT_PUBLIC_ prefix so Next.js never inlines it into client bundles.
 */
export function getRoutingProvider(): RoutingProvider {
  const which = (process.env.ROUTING_PROVIDER ?? "ors").toLowerCase();
  if (which === "osrm") return createOsrmProvider();
  const key = process.env.ORS_API_KEY?.trim();
  // Treat the .env.example placeholder as "not set".
  if (!key || key.startsWith("your-")) {
    throw new RoutingError(
      "missing_key",
      "Directions are not set up: ORS_API_KEY is missing on the server. Add it to .env.local (see .env.example).",
      503,
    );
  }
  return createOrsProvider(key);
}
