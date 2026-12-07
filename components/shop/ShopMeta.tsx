import { Star } from "lucide-react";
import type { Shop } from "@/types";
import { formatKm, formatPrice, formatRating } from "@/lib/format";
import { hasDryClean, hasPickupDelivery, hasSelfService, headlinePrice, isOpen24Hours } from "@/lib/shops";
import { servicesFromText } from "@/lib/listing";

/**
 * The rating to show: the app's own reviews (v2) first, else the rating from a public listing.
 * { value, count, source } — source is null for the app's own reviews.
 */
export function shownRating(shop: Shop): { value: number; count: number | null; source: string | null } | null {
  if (shop.avg_rating != null && shop.review_count > 0) return { value: shop.avg_rating, count: shop.review_count, source: null };
  if (shop.listed_rating != null)
    return { value: shop.listed_rating, count: shop.listed_review_count, source: shop.rating_source ?? "a public listing" };
  return null;
}

/** "4.5 ★ (12) · 0.4 km · from ₱25/kg" */
export function ShopMeta({ shop }: { shop: Shop }) {
  const price = headlinePrice(shop);
  const r = shownRating(shop);
  const parts: React.ReactNode[] = [];
  if (r)
    parts.push(
      <span
        key="r"
        className="inline-flex items-center gap-0.5"
        title={r.source ? `Rating from ${r.source}` : undefined}
      >
        {formatRating(r.value)}
        <Star className="size-3.5 fill-amber-400 text-amber-500" aria-label="stars" />
        {r.count != null && <span className="text-muted-foreground">({r.count})</span>}
      </span>,
    );
  if (shop.distance_m != null) parts.push(<span key="d">{formatKm(shop.distance_m)}</span>);
  if (shop.area && !shop.distance_m) parts.push(<span key="a">{shop.area}</span>);
  if (price)
    parts.push(
      <span key="p" className="font-medium text-foreground">
        {formatPrice(price.price, price.unit)}
      </span>,
    );
  if (!parts.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      {parts.map((p, i) => (
        <span key={i} className="inline-flex items-center gap-1.5">
          {i > 0 && <span aria-hidden>·</span>}
          {p}
        </span>
      ))}
    </span>
  );
}

export function ServiceTags({ shop }: { shop: Shop }) {
  const fromText = servicesFromText(shop.services_text);
  const tags = [
    isOpen24Hours(shop) && "Open 24 hours",
    hasSelfService(shop) && "Self-service",
    (shop.services_text ? fromText.dropoff : shop.has_dropoff) && "Drop-off",
    hasPickupDelivery(shop) && "Pickup & delivery",
    hasDryClean(shop) && "Dry cleaning",
  ].filter(Boolean) as string[];
  if (!tags.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => (
        <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-xs text-gray-700">
          {t}
        </span>
      ))}
    </span>
  );
}
