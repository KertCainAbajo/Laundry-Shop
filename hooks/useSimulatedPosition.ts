"use client";

import { useEffect, useMemo, useState } from "react";
import type { LngLatTuple, UserPosition } from "@/types";
import { bearing, lineLength, pointAlong, tupleToLatLng } from "@/lib/geo";

/** Walking pace × speed-up so a test walk doesn't take 10 minutes. */
const WALK_SPEED_MPS = 1.4;

/**
 * DEV ONLY: fake GPS that walks along the route, so live mode can be tested on a laptop.
 * `offsetM` pushes the fake position sideways (north) to test off-route re-routing.
 */
export function useSimulatedPosition(opts: {
  enabled: boolean;
  coordinates: LngLatTuple[] | null;
  speedUp?: number;
  offsetM?: number;
}): UserPosition | null {
  const { enabled, coordinates, speedUp = 6, offsetM = 0 } = opts;
  const [state, setState] = useState<{ line: LngLatTuple[] | null; distance: number }>({ line: null, distance: 0 });

  useEffect(() => {
    if (!enabled || !coordinates || coordinates.length < 2) return;
    const total = lineLength(coordinates);
    const id = window.setInterval(() => {
      setState((s) => {
        // A new route (re-route) restarts from its beginning — which is where we are.
        const base = s.line === coordinates ? s.distance : 0;
        return { line: coordinates, distance: Math.min(total, base + WALK_SPEED_MPS * speedUp) };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [enabled, coordinates, speedUp]);

  const distance = state.line === coordinates ? state.distance : 0;
  return useMemo(() => {
    if (!enabled || !coordinates || coordinates.length < 2) return null;
    const here = pointAlong(coordinates, distance);
    const ahead = pointAlong(coordinates, distance + 5);
    const p = tupleToLatLng(here);
    return {
      lat: p.lat + offsetM / 111_195,
      lng: p.lng,
      accuracy: 5,
      heading: here[0] === ahead[0] && here[1] === ahead[1] ? null : bearing(p, tupleToLatLng(ahead)),
      speed: WALK_SPEED_MPS * speedUp,
      timestamp: distance, // stable per tick; not wall-clock
    };
  }, [enabled, coordinates, distance, offsetM, speedUp]);
}
