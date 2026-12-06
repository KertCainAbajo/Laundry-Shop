"use client";

import type { RouteStep } from "@/types";
import { formatDistance } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ManeuverIcon } from "./maneuver";

/** Step-by-step directions. Tapping a step zooms the map there. */
export function StepsList({
  steps,
  activeIndex = -1,
  onStepClick,
}: {
  steps: RouteStep[];
  activeIndex?: number;
  onStepClick: (step: RouteStep, index: number) => void;
}) {
  return (
    <ol className="divide-y" aria-label="Step-by-step directions">
      {steps.map((s, i) => (
        <li key={i}>
          <button
            type="button"
            onClick={() => onStepClick(s, i)}
            aria-current={i === activeIndex ? "step" : undefined}
            className={cn(
              "flex w-full items-start gap-3 px-1 py-2.5 text-left text-sm hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
              i === activeIndex && "bg-primary/5 font-medium",
            )}
          >
            <ManeuverIcon instruction={s.instruction} isArrival={s.isArrival} className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              {s.instruction}
              {!s.isArrival && s.distance_m > 0 && (
                <span className="text-muted-foreground"> · {formatDistance(s.distance_m)}</span>
              )}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
