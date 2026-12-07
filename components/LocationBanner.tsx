"use client";

import { MapPinOff } from "lucide-react";
import type { GeoStatus } from "@/hooks/useGeolocation";

/** Shown when location is denied/unavailable: default area + tap the map to set your location. */
export function LocationBanner({
  status,
  onRetry,
  manualSet,
  fallbackName,
}: {
  status: GeoStatus;
  onRetry: () => void;
  manualSet: boolean;
  /** Where distances are measured from instead, e.g. "Marfori Heights". */
  fallbackName: string;
}) {
  return (
    <div role="status" className="pointer-events-auto flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 shadow-md ring-1 ring-amber-200">
      <MapPinOff className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Turn on location to see shops near you</p>
        <p>
          {manualSet
            ? "Using the spot you picked. Tap the map again to move it."
            : `Showing distances from ${fallbackName}. ${status === "unsupported" ? "Tap" : "Or tap"} the map to set your location.`}
        </p>
      </div>
      {status !== "unsupported" && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-full border border-amber-300 bg-white px-3 py-1.5 font-medium hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-amber-400"
        >
          Try again
        </button>
      )}
    </div>
  );
}
