"use client";

import { Crosshair, LocateFixed, RefreshCw, WashingMachine } from "lucide-react";
import { cn } from "@/lib/utils";

const fab =
  "pointer-events-auto inline-flex items-center justify-center rounded-full bg-background text-foreground shadow-md ring-1 ring-black/10 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/60 disabled:opacity-60";

export function MyLocationButton({ onClick, active }: { onClick: () => void; active: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label="Show my location" title="My location" className={cn(fab, "size-11")}>
      {active ? <LocateFixed className="size-5 text-[#1a73e8]" /> : <Crosshair className="size-5" />}
    </button>
  );
}

export function SearchAreaButton({ onClick, loading }: { onClick: () => void; loading?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={cn(fab, "h-10 gap-2 px-4 text-sm font-medium text-primary")}
    >
      <RefreshCw className={cn("size-4", loading && "animate-spin")} aria-hidden />
      Search this area
    </button>
  );
}

export function NearestOpenButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(fab, "h-11 gap-2 bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90")}
    >
      <WashingMachine className="size-5" aria-hidden />
      Nearest open shop
    </button>
  );
}
