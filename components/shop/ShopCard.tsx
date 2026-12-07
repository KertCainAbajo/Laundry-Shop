"use client";

import type { Shop } from "@/types";
import { cn } from "@/lib/utils";
import { OpenBadge } from "./OpenBadge";
import { ServiceTags, ShopMeta } from "./ShopMeta";
import { ShopPhoto } from "./ShopPhoto";

/** One row in the shop list. Whole row is a button (keyboard + screen-reader friendly). */
export function ShopCard({
  shop,
  selected,
  onSelect,
  onHover,
}: {
  shop: Shop;
  selected?: boolean;
  onSelect: (shop: Shop) => void;
  onHover?: (id: string | null) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(shop)}
      onMouseEnter={() => onHover?.(shop.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(shop.id)}
      onBlur={() => onHover?.(null)}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50",
        selected && "bg-primary/5",
      )}
    >
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block truncate font-semibold">{shop.name}</span>
        <ShopMeta shop={shop} />
        <OpenBadge hours={shop.hours} hoursText={shop.hours_text} isBusy={shop.is_busy} />
        <ServiceTags shop={shop} />
      </span>
      <ShopPhoto photos={shop.photos} name={shop.name} className="size-20 shrink-0 rounded-lg" />
    </button>
  );
}

export function ShopCardSkeleton() {
  return (
    <div className="flex gap-3 px-4 py-3" aria-hidden>
      <div className="flex-1 space-y-2">
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
      </div>
      <div className="size-20 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
