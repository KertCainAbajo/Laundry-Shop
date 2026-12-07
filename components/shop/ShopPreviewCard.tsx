"use client";

import { X } from "lucide-react";
import type { Shop } from "@/types";
import { OpenBadge } from "./OpenBadge";
import { ShopActions } from "./ShopActions";
import { OutdatedNote, ShopFacts } from "./ShopFacts";
import { ShopMeta } from "./ShopMeta";
import { ShopPhoto } from "./ShopPhoto";

/** Phone: card that slides up when a pin is tapped. */
export function ShopPreviewCard({
  shop,
  onClose,
  onDirections,
  onDetails,
}: {
  shop: Shop;
  onClose: () => void;
  /** Absent for shops listed without a location. */
  onDirections?: () => void;
  onDetails: () => void;
}) {
  return (
    <section
      aria-label={`${shop.name} preview`}
      className="pointer-events-auto animate-in slide-in-from-bottom-8 fade-in-0 rounded-2xl bg-background p-3 shadow-xl ring-1 ring-black/5 duration-200"
    >
      <div className="flex gap-3">
        <ShopPhoto photos={shop.photos} name={shop.name} className="size-20 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{shop.name}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="-mt-1 -mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <X className="size-5" />
            </button>
          </div>
          <ShopMeta shop={shop} />
          <OpenBadge hours={shop.hours} hoursText={shop.hours_text} isBusy={shop.is_busy} />
        </div>
      </div>
      <div className="mt-2 max-h-[30dvh] space-y-2 overflow-y-auto">
        <ShopFacts shop={shop} compact />
        <OutdatedNote shop={shop} />
      </div>
      <ShopActions shop={shop} onDirections={onDirections} onDetails={onDetails} className="mt-3" />
    </section>
  );
}
