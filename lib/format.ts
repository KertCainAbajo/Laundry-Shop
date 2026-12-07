import type { Service, ServiceUnit } from "@/types";

/** "350 m", "1.2 km", "12 km". */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "—";
  if (meters < 1000) {
    const rounded = meters < 100 ? Math.round(meters / 5) * 5 : Math.round(meters / 10) * 10;
    if (rounded >= 1000) return "1 km";
    return `${rounded} m`;
  }
  const km = meters / 1000;
  if (km < 10) {
    const s = (Math.round(km * 10) / 10).toFixed(1);
    return `${s.endsWith(".0") ? s.slice(0, -2) : s} km`;
  }
  return `${Math.round(km)} km`;
}

/** Straight-line distance to a shop in km: "0.4 km", "2.5 km", "12 km" (never "0.0 km"). */
export function formatKm(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "—";
  const km = meters / 1000;
  if (km < 10) return `${Math.max(0.1, Math.round(km * 10) / 10).toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** "1 min", "8 min", "1 hr", "1 hr 5 min". Rounds up to the next minute (min. 1 min). */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "—";
  const totalMin = Math.max(1, Math.ceil(seconds / 60));
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

/** "₱25", "₱25.50", "₱1,200". */
export function formatPeso(amount: number): string {
  const hasCents = Math.round(amount * 100) % 100 !== 0;
  return (
    "₱" +
    amount.toLocaleString("en-PH", {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

const UNIT_LABEL: Record<ServiceUnit, string> = { kg: "kg", load: "load", item: "item" };

/** "₱25/kg", "₱60/load", "₱15/item". */
export function formatPrice(price: number, unit: ServiceUnit): string {
  return `${formatPeso(price)}/${UNIT_LABEL[unit]}`;
}

export function formatServicePrice(s: Pick<Service, "price" | "unit" | "min_quantity">): string {
  const base = formatPrice(s.price, s.unit);
  return s.min_quantity ? `${base} · min ${Number(s.min_quantity)} ${s.unit}` : base;
}

/** "21:00" / "21:00:00" → "9 PM"; "07:30" → "7:30 AM"; "00:00" → "12 AM". */
export function formatTime12(hhmm: string): string {
  const [hStr, mStr = "0"] = hhmm.split(":");
  const h = Number(hStr) % 24;
  const m = Number(mStr);
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Clock time of a Date in Manila, e.g. "3:45 PM", "9 PM". */
export function formatClock(date: Date, timeZone = "Asia/Manila"): string {
  return date
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone })
    .replace(/ | /g, " ")
    .replace(":00 ", " ");
}

/** "4.5" for ratings. */
export function formatRating(r: number | null): string | null {
  return r == null ? null : (Math.round(r * 10) / 10).toFixed(1);
}

/** A listing may hold several numbers: "+63 920 858 24 00;+63936 728 2366" → two numbers. */
export function splitPhones(phone: string | null | undefined): string[] {
  return (phone ?? "")
    .split(/[;\/,]|\s{2,}|\bor\b/i)
    .map((p) => p.trim())
    .filter((p) => p.replace(/\D/g, "").length >= 7);
}

/** tel: link for one number: keeps digits and a leading +. */
export function telHref(phone: string): string {
  const t = phone.trim();
  return `tel:${t.startsWith("+") ? "+" : ""}${t.replace(/\D/g, "")}`;
}
