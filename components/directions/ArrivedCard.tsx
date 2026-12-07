"use client";

import { PartyPopper } from "lucide-react";
import type { Shop } from "@/types";
import { OpenBadge } from "@/components/shop/OpenBadge";
import { PriceList } from "@/components/shop/PriceList";
import { secondaryAction, primaryAction } from "@/components/shop/ShopActions";

/** "You've arrived at [Shop]" with hours, prices and call. */
export function ArrivedCard({ shop, onDone }: { shop: Shop; onDone: () => void }) {
  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby="arrived-title"
      className="pointer-events-auto max-h-[70vh] animate-in slide-in-from-bottom-8 fade-in-0 space-y-3 overflow-y-auto rounded-2xl bg-background p-4 shadow-xl ring-1 ring-black/5"
    >
      <div className="flex items-center gap-2">
        <PartyPopper className="size-6 text-primary" aria-hidden />
        <h2 id="arrived-title" className="text-lg font-semibold">
          You&apos;ve arrived at {shop.name}
        </h2>
      </div>
      <OpenBadge hours={shop.hours} hoursText={shop.hours_text} isBusy={shop.is_busy} />
      <PriceList services={shop.services.slice(0, 4)} />
      <div className="flex flex-wrap gap-2">
        {shop.phone && (
          <a className={secondaryAction} href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`}>
            Call {shop.phone}
          </a>
        )}
        <button type="button" className={primaryAction} onClick={onDone} autoFocus>
          Done
        </button>
      </div>
    </section>
  );
}
