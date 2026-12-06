"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UserPosition } from "@/types";

export type GeoStatus = "idle" | "locating" | "granted" | "denied" | "unavailable" | "timeout" | "unsupported";

export interface GeolocationState {
  position: UserPosition | null;
  status: GeoStatus;
  error: string | null;
  /** Ask again (e.g. "My location" button or "Try again"). */
  request: () => void;
}

export function toUserPosition(p: GeolocationPosition): UserPosition {
  return {
    lat: p.coords.latitude,
    lng: p.coords.longitude,
    accuracy: p.coords.accuracy,
    heading: p.coords.heading != null && !Number.isNaN(p.coords.heading) ? p.coords.heading : null,
    speed: p.coords.speed,
    timestamp: p.timestamp,
  };
}

export function geoErrorStatus(err: GeolocationPositionError): GeoStatus {
  if (err.code === err.PERMISSION_DENIED) return "denied";
  if (err.code === err.TIMEOUT) return "timeout";
  return "unavailable";
}

const ERROR_TEXT: Partial<Record<GeoStatus, string>> = {
  denied: "Location permission was denied.",
  unavailable: "Your location is unavailable right now.",
  timeout: "Finding your location took too long.",
  unsupported: "This browser can't share your location.",
};

/** One-shot location (getCurrentPosition) on mount and on request(). */
export function useGeolocation(): GeolocationState {
  const [position, setPosition] = useState<UserPosition | null>(null);
  const [status, setStatus] = useState<GeoStatus>("idle");
  const mounted = useRef(true);

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setStatus("unsupported");
      return;
    }
    setStatus((s) => (s === "granted" ? s : "locating"));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (!mounted.current) return;
        setPosition(toUserPosition(p));
        setStatus("granted");
      },
      (err) => {
        if (!mounted.current) return;
        setStatus(geoErrorStatus(err));
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }, []);

  useEffect(() => {
    mounted.current = true;
    // Defer so the first paint isn't blocked and we don't set state synchronously in the effect.
    const id = window.setTimeout(request, 0);
    return () => {
      mounted.current = false;
      window.clearTimeout(id);
    };
  }, [request]);

  return { position, status, error: ERROR_TEXT[status] ?? null, request };
}
