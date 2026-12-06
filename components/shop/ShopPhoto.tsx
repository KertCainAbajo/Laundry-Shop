import { WashingMachine } from "lucide-react";
import { cn } from "@/lib/utils";

/** First photo, or a washing-machine placeholder. Photos are pre-compressed (≤1280 px WebP) before upload. */
export function ShopPhoto({ photos, name, className }: { photos: string[]; name: string; className?: string }) {
  const src = photos[0];
  if (!src) {
    return (
      <div className={cn("flex items-center justify-center bg-sky-50 text-sky-700", className)} aria-hidden>
        <WashingMachine className="size-1/3 max-h-12 max-w-12" strokeWidth={1.5} />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage URLs; avoid Vercel image-optimisation quota
  return <img src={src} alt={`Photo of ${name}`} loading="lazy" className={cn("object-cover", className)} />;
}
