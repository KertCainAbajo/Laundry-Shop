import { Star } from "lucide-react";
import type { Shop } from "@/types";
import { formatDistance, formatPrice, formatRating } from "@/lib/format";
import { headlinePrice } from "@/lib/shops";

/** "4.5 ★ (12) · 350 m · from ₱25/kg" */
export function ShopMeta({ shop }: { shop: Shop }) {
  const price = headlinePrice(shop);
  const rating = formatRating(shop.avg_rating);
  const parts: React.ReactNode[] = [];
  if (rating)
    parts.push(
      <span key="r" className="inline-flex items-center gap-0.5">
        {rating}
        <Star className="size-3.5 fill-amber-400 text-amber-500" aria-label="stars" />
        <span className="text-muted-foreground">({shop.review_count})</span>
      </span>,
    );
  if (shop.distance_m != null) parts.push(<span key="d">{formatDistance(shop.distance_m)}</span>);
  if (price)
    parts.push(
      <span key="p" className="font-medium text-foreground">
        {formatPrice(price.price, price.unit)}
      </span>,
    );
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
  const tags = [
    shop.has_self_service && "Self-service",
    shop.has_dropoff && "Drop-off",
    shop.has_pickup_delivery && "Pickup & delivery",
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
