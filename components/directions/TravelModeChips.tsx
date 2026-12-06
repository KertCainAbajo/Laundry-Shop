"use client";

import { Car, Footprints } from "lucide-react";
import type { TravelMode } from "@/types";
import { cn } from "@/lib/utils";

const MODES: { mode: TravelMode; label: string; Icon: typeof Car }[] = [
  { mode: "walk", label: "Walk", Icon: Footprints },
  { mode: "drive", label: "Drive", Icon: Car },
];

export function TravelModeChips({
  value,
  onChange,
  durations,
}: {
  value: TravelMode;
  onChange: (m: TravelMode) => void;
  durations?: Partial<Record<TravelMode, string>>;
}) {
  return (
    <div role="radiogroup" aria-label="Travel mode" className="flex gap-2">
      {MODES.map(({ mode, label, Icon }) => {
        const active = value === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(mode)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              active ? "border-primary bg-primary/10 text-primary" : "bg-background text-foreground hover:bg-muted",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
            {durations?.[mode] && <span className="font-normal">· {durations[mode]}</span>}
          </button>
        );
      })}
    </div>
  );
}
