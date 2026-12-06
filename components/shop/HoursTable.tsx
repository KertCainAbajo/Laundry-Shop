"use client";

import type { ShopHours } from "@/types";
import { DAY_NAMES_LONG, formatDayHours, manilaDayOfWeek } from "@/lib/hours";
import { useNow } from "@/hooks/useNow";
import { cn } from "@/lib/utils";

/** Weekly hours, Monday first, today highlighted (Manila time). */
export function HoursTable({ hours }: { hours: ShopHours[] }) {
  const now = useNow();
  const today = now ? manilaDayOfWeek(now) : -1;
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Opening hours</caption>
      <tbody>
        {order.map((d) => (
          <tr key={d} className={cn(d === today && "font-semibold")} aria-current={d === today ? "date" : undefined}>
            <th scope="row" className="py-1 pr-4 text-left font-normal">
              <span className={cn(d === today && "font-semibold")}>{DAY_NAMES_LONG[d]}</span>
              {d === today && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-xs text-primary">Today</span>}
            </th>
            <td className="py-1 text-right tabular-nums">{formatDayHours(hours, d)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
