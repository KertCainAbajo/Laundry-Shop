import type { RouteErrorCode, RouteRequest, RouteResult, RoutingProviderName } from "@/types";

/** A directions backend. Implementations: OpenRouteService (default), OSRM (backup). */
export interface RoutingProvider {
  name: RoutingProviderName;
  getRoute(req: RouteRequest, signal?: AbortSignal): Promise<RouteResult>;
}

export class RoutingError extends Error {
  constructor(
    public code: RouteErrorCode,
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "RoutingError";
  }
}
