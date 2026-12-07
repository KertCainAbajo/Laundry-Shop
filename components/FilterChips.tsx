"use client";

import { SlidersHorizontal } from "lucide-react";
import { ANY_RADIUS, RADIUS_OPTIONS, type RadiusOption, type ShopFilters } from "@/types";
import { formatDistance } from "@/lib/format";
import { cn } from "@/lib/utils";

// Matched from both structured data and the listings' services / hours text (lib/shops.ts).
const CHIPS: { key: "openNow" | "selfService" | "dryClean" | "pickup" | "open24" | "hasPhone"; label: string }[] = [
  { key: "openNow", label: "Open now" },
  { key: "selfService", label: "Self-service" },
  { key: "dryClean", label: "Dry cleaning" },
  { key: "pickup", label: "Pickup & delivery" },
  { key: "open24", label: "Open 24 hours" },
  { key: "hasPhone", label: "Has phone number" },
];

const chip =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function FilterChips({
  filters,
  onChange,
  onMoreFilters,
  moreCount,
  className,
}: {
  filters: ShopFilters;
  onChange: (update: Partial<ShopFilters>) => void;
  onMoreFilters: () => void;
  /** Active filters that live in the dialog. */
  moreCount: number;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]", className)} role="group" aria-label="Filters">
      {CHIPS.map(({ key, label }) => {
        const on = filters[key];
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange({ [key]: !on })}
            className={cn(chip, on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted")}
          >
            {label}
          </button>
        );
      })}
      <label className={cn(chip, "relative cursor-pointer bg-background pr-2 hover:bg-muted")}>
        <span className="sr-only">Search radius</span>
        <select
          value={filters.radius}
          onChange={(e) => onChange({ radius: Number(e.target.value) as RadiusOption })}
          className="cursor-pointer appearance-none bg-transparent pr-4 outline-none"
        >
          {RADIUS_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r === ANY_RADIUS ? "All distances" : `Within ${formatDistance(r)}`}
            </option>
          ))}
        </select>
        <span aria-hidden className="pointer-events-none absolute right-2.5 text-xs">
          ▾
        </span>
      </label>
      <button type="button" onClick={onMoreFilters} className={cn(chip, "bg-background hover:bg-muted")}>
        <SlidersHorizontal className="size-4" aria-hidden />
        More filters{moreCount > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{moreCount}</span>}
      </button>
    </div>
  );
}
