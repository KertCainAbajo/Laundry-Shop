import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShopDetails } from "@/components/shop/ShopDetails";
import { SUPABASE_NOT_CONFIGURED } from "@/lib/env";
import { formatPrice } from "@/lib/format";
import { headlinePrice } from "@/lib/shops";
import { loadShop } from "@/lib/server/shop-data";

export async function generateMetadata({ params }: PageProps<"/shop/[id]">): Promise<Metadata> {
  const { id } = await params;
  const res = await loadShop(id);
  if (res.status === "not_configured") return { title: "Laundry shop" };
  if (res.status !== "ok") return { title: "Shop not found", robots: { index: false } };
  const { shop } = res;
  const price = headlinePrice(shop);
  const description = [
    `${shop.name}${shop.address ? `, ${shop.address}` : ""}.`,
    price ? `Laundry from ${formatPrice(price.price, price.unit)}.` : null,
    "See prices, opening hours, and get directions.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    title: shop.name,
    description,
    alternates: { canonical: `/shop/${shop.id}` },
    openGraph: {
      title: shop.name,
      description,
      type: "website",
      images: shop.photos[0] ? [{ url: shop.photos[0] }] : undefined,
    },
    twitter: { card: shop.photos[0] ? "summary_large_image" : "summary", title: shop.name, description },
  };
}

export default function ShopPage({ params }: PageProps<"/shop/[id]">) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-12">
      <nav className="mb-3">
        <Link
          href="/"
          className="-ml-2 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-4" aria-hidden /> Map
        </Link>
      </nav>
      <main>
        <Suspense fallback={<DetailsSkeleton />}>
          <ShopContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function ShopContent({ params }: { params: PageProps<"/shop/[id]">["params"] }) {
  const { id } = await params;
  const res = await loadShop(id);
  if (res.status === "not_configured") {
    return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">{SUPABASE_NOT_CONFIGURED}</p>;
  }
  if (res.status === "not_found") notFound();
  return <ShopDetails shop={res.shop} headingLevel={1} />;
}

function DetailsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading shop">
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
      <div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
      <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
      <div className="h-10 w-64 animate-pulse rounded-full bg-muted" />
      <div className="h-40 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
