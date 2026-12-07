"use client";

import { Clock, MapPin, Phone, Star, Wrench } from "lucide-react";
import type { Shop } from "@/types";
import { formatRating, splitPhones, telHref } from "@/lib/format";
import { openStatus } from "@/lib/hours";
import { useNow } from "@/hooks/useNow";
import { shownRating } from "./ShopMeta";

const NOT_LISTED = <span className="text-muted-foreground italic">Not listed</span>;

/**
 * Address, phone, hours, services and rating — each row says "Not listed" when missing.
 * Used in the pin preview (compact) and in the full details.
 */
export function ShopFacts({ shop, compact = false }: { shop: Shop; compact?: boolean }) {
  const now = useNow();
  const phones = splitPhones(shop.phone);
  // Add the area unless the address already names it ("…, Marfori Heights" + "Marfori Heights").
  const address =
    shop.area && !(shop.address ?? "").toLowerCase().includes(shop.area.toLowerCase())
      ? [shop.address, shop.area].filter(Boolean).join(", ")
      : (shop.address ?? shop.area ?? "");
  const rating = shownRating(shop);
  // Weekly hours we could read → today's status; otherwise the listing's own words.
  const hours = shop.hours.length && now ? openStatus(shop.hours, now).label : shop.hours_text;

  return (
    <dl className={compact ? "space-y-1 text-sm" : "space-y-2 text-sm"}>
      <Row icon={MapPin} label="Address">
        {address || NOT_LISTED}
        {shop.location_quality === "approximate" && (
          <span className="block text-xs text-muted-foreground">Approximate location (street level) — look for the sign.</span>
        )}
        {shop.location_quality === "missing" && (
          <span className="block text-xs text-muted-foreground">Location not mapped — call ahead to ask where it is.</span>
        )}
      </Row>
      <Row icon={Phone} label="Phone">
        {phones.length
          ? phones.map((p, i) => (
              <span key={p}>
                {i > 0 && ", "}
                <a className="text-primary underline-offset-2 hover:underline" href={telHref(p)}>
                  {p}
                </a>
              </span>
            ))
          : NOT_LISTED}
      </Row>
      {(compact || !shop.hours.length) && (
        <Row icon={Clock} label="Hours">
          {hours || NOT_LISTED}
        </Row>
      )}
      {(compact || !shop.services.length) && (
        <Row icon={Wrench} label="Services">
          {shop.services_text || (shop.services.length ? shop.services.map((s) => s.name).join(", ") : NOT_LISTED)}
        </Row>
      )}
      <Row icon={Star} label="Rating">
        {rating ? (
          <>
            {formatRating(rating.value)} ★
            {rating.count != null && ` · ${rating.count} ${rating.count === 1 ? "review" : "reviews"}`}
            {rating.source && <span className="text-muted-foreground"> on {rating.source}</span>}
          </>
        ) : (
          NOT_LISTED
        )}
      </Row>
    </dl>
  );
}

function Row({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0">
        <Icon className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 flex-1 break-words">{children}</dd>
    </div>
  );
}

/** "Info may be outdated, call ahead" + where the listing came from. */
export function OutdatedNote({ shop }: { shop: Shop }) {
  return (
    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950 ring-1 ring-amber-200">
      Info may be outdated, call ahead.
      {shop.source && <span className="block text-amber-900/80">Source: {shop.source}</span>}
    </p>
  );
}
