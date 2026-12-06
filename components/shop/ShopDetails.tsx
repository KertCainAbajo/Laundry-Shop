"use client";

import { MapPin, Phone } from "lucide-react";
import type { Shop } from "@/types";
import { HoursTable } from "./HoursTable";
import { FavoriteButton } from "./FavoriteButton";
import { OpenBadge } from "./OpenBadge";
import { PriceList } from "./PriceList";
import { ShopActions } from "./ShopActions";
import { ServiceTags, ShopMeta } from "./ShopMeta";
import { ShopPhoto } from "./ShopPhoto";

/** Full shop details: used in the side panel / sheet and on /shop/[id]. */
export function ShopDetails({
  shop,
  onDirections,
  headingLevel = 2,
}: {
  shop: Shop;
  onDirections?: () => void;
  headingLevel?: 1 | 2;
}) {
  const H = headingLevel === 1 ? "h1" : "h2";
  return (
    <article className="space-y-5">
      {shop.photos.length > 0 ? (
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
          {shop.photos.map((src, i) => (
            <ShopPhoto
              key={src}
              photos={[src]}
              name={`${shop.name} (${i + 1})`}
              className="h-44 w-72 shrink-0 snap-start rounded-xl"
            />
          ))}
        </div>
      ) : (
        <ShopPhoto photos={[]} name={shop.name} className="h-32 w-full rounded-xl" />
      )}

      <header className="space-y-2">
        <div className="flex items-start gap-3">
          <H className="min-w-0 flex-1 text-xl font-semibold leading-tight">{shop.name}</H>
          <FavoriteButton shop={shop} />
        </div>
        <ShopMeta shop={shop} />
        <OpenBadge hours={shop.hours} isBusy={shop.is_busy} />
        <ServiceTags shop={shop} />
      </header>

      <ShopActions shop={shop} onDirections={onDirections} />

      <section className="space-y-2 text-sm">
        {shop.address && (
          <p className="flex gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>{shop.address}</span>
          </p>
        )}
        {shop.phone && (
          <p className="flex gap-2">
            <Phone className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <a className="text-primary underline-offset-2 hover:underline" href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`}>
              {shop.phone}
            </a>
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Services &amp; prices</h3>
        <PriceList services={shop.services} />
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Hours</h3>
        <HoursTable hours={shop.hours} />
      </section>
    </article>
  );
}
