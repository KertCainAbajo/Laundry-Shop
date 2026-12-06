"use client";

import { X } from "lucide-react";
import { formatClock, formatDistance, formatDuration } from "@/lib/format";
import { useNow } from "@/hooks/useNow";

/** Live mode bottom bar: remaining time · distance · arrival time · End. */
export function LiveNavBar({ remainingS, remainingM, onEnd }: { remainingS: number; remainingM: number; onEnd: () => void }) {
  const now = useNow();
  const eta = now ? formatClock(new Date(now.getTime() + remainingS * 1000)) : "—";
  return (
    <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-background px-4 py-3 shadow-xl ring-1 ring-black/5">
      <div className="min-w-0 flex-1" aria-live="off">
        <p className="text-xl font-semibold text-[#188038]">{formatDuration(remainingS)}</p>
        <p className="text-sm text-muted-foreground">
          {formatDistance(remainingM)} · Arrive {eta}
        </p>
      </div>
      <button
        type="button"
        onClick={onEnd}
        className="inline-flex h-11 items-center gap-1.5 rounded-full bg-red-600 px-5 font-semibold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-red-300"
      >
        <X className="size-4" aria-hidden /> End
      </button>
    </div>
  );
}
