import type { ShopHours } from "@/types";
import { isOpenAt, nextOpening, closesAt } from "./hours";
import { formatClock } from "./format";

/** Warning shown in route preview when the shop won't be open on arrival, or null. */
export function arrivalWarning(hours: ShopHours[], now: Date, durationS: number): string | null {
  if (!hours.length) return null;
  const arrival = new Date(now.getTime() + durationS * 1000);
  if (isOpenAt(hours, arrival)) return null;
  if (isOpenAt(hours, now)) {
    const end = closesAt(hours, now);
    return `Closes at ${end ? formatClock(end) : "soon"} — before you arrive (${formatClock(arrival)}).`;
  }
  const next = nextOpening(hours, arrival);
  return `Closed when you arrive${next ? ` · Opens ${formatClock(next)}` : ""}.`;
}
