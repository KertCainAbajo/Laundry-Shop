"use client";

import type { RouteStep } from "@/types";
import { formatDistance } from "@/lib/format";
import { ManeuverIcon } from "./maneuver";

/** Live mode: "In 50 m, turn left onto Mabini St". */
export function NextTurnBanner({ step, distanceM, rerouting }: { step: RouteStep | null; distanceM: number; rerouting: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-[#0b6e3a] px-4 py-3 text-white shadow-lg"
    >
      {rerouting ? (
        <p className="text-base font-semibold">Finding a new route…</p>
      ) : step ? (
        <>
          <ManeuverIcon instruction={step.instruction} isArrival={step.isArrival} className="size-8 shrink-0" />
          <div className="min-w-0">
            <p className="text-2xl leading-tight font-bold">{formatDistance(distanceM)}</p>
            <p className="truncate text-base">{lowerFirst(step.instruction)}</p>
          </div>
        </>
      ) : (
        <p className="text-base font-semibold">Continue to the destination · {formatDistance(distanceM)}</p>
      )}
    </div>
  );
}

function lowerFirst(s: string) {
  return s.length ? s[0].toUpperCase() + s.slice(1) : s;
}
