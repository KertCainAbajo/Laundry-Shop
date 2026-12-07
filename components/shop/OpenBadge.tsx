"use client";

import type { ShopHours } from "@/types";
import { openStatus } from "@/lib/hours";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

/** "Open · Closes 9 PM" / "Closed · Opens 7 AM" with a coloured dot. Computed in the browser (Manila time). */
export function OpenBadge({
  hours,
  hoursText,
  isBusy = false,
  className,
  compact = false,
}: {
  hours: ShopHours[];
  /** The listing's own hours text, shown when the weekly hours couldn't be read. */
  hoursText?: string | null;
  isBusy?: boolean;
  className?: string;
  compact?: boolean;
}) {
  const now = useNow();
  if (!now) return <span className={cn("inline-block h-4 w-24 animate-pulse rounded bg-muted", className)} aria-hidden />;
  const status = openStatus(hours, now);
  const [head, ...rest] = status.label.split(" · ");
  const busy = status.isOpen && isBusy;
  const unknown = hours.length === 0;
  if (unknown && hoursText) {
    return (
      <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-sm", className)}>
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-blue-600" />
        <span className="truncate text-gray-700">Hours: {hoursText}</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)}>
      <span
        aria-hidden
        className={cn(
          "size-2 shrink-0 rounded-full",
          // Same colours as the map pins (components/map/pinImages.ts).
          busy ? "bg-orange-500" : status.isOpen ? "bg-green-600" : unknown ? "bg-blue-600" : "bg-gray-400",
        )}
      />
      <span className={cn("font-medium", busy ? "text-orange-700" : status.isOpen ? "text-green-700" : "text-gray-700")}>
        {busy ? "Busy" : head}
      </span>
      {!compact && rest.length > 0 && <span className="text-muted-foreground">· {rest.join(" · ")}</span>}
    </span>
  );
}
