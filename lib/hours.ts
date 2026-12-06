/**
 * Opening-hours logic. All times are Asia/Manila (UTC+8, no daylight saving).
 *
 * Conventions (see supabase/seed.sql):
 *  - day_of_week 0 = Sunday … 6 = Saturday
 *  - close_time > open_time  → same-day hours (08:00–18:00)
 *  - close_time <= open_time → closes after midnight (07:00–02:00, 10:00–00:00)
 *  - open_time = close_time = 00:00 → open 24 hours that day
 */
import type { ShopHours } from "@/types";
import { formatTime12 } from "./format";

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const DAY_NAMES_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

interface ManilaClock {
  dow: number;
  minutes: number;
  /** UTC ms of today's Manila midnight. */
  midnightMs: number;
}

export function manilaClock(date: Date): ManilaClock {
  const local = date.getTime() + MANILA_OFFSET_MS;
  const dayStartLocal = Math.floor(local / DAY_MS) * DAY_MS;
  const d = new Date(local);
  return {
    dow: d.getUTCDay(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    midnightMs: dayStartLocal - MANILA_OFFSET_MS,
  };
}

/** Today's day_of_week in Manila. */
export function manilaDayOfWeek(date: Date = new Date()): number {
  return manilaClock(date).dow;
}

function toMinutes(t: string): number {
  const [h, m = "0"] = t.split(":");
  return Number(h) * 60 + Number(m);
}

interface DaySpan {
  open: number;
  /** Minutes from that day's midnight; may exceed 1440 when it closes after midnight. */
  close: number;
}

function spanFor(hours: ShopHours[], dow: number): DaySpan | null {
  const row = hours.find((h) => h.day_of_week === ((dow % 7) + 7) % 7);
  if (!row || row.is_closed || !row.open_time || !row.close_time) return null;
  const open = toMinutes(row.open_time);
  let close = toMinutes(row.close_time);
  if (close <= open) close += 1440;
  return { open, close };
}

/** Is the shop open at the given moment? */
export function isOpenAt(hours: ShopHours[], date: Date): boolean {
  const { dow, minutes } = manilaClock(date);
  const today = spanFor(hours, dow);
  if (today && minutes >= today.open && minutes < today.close) return true;
  const yesterday = spanFor(hours, dow - 1);
  if (yesterday && minutes + 1440 >= yesterday.open && minutes + 1440 < yesterday.close) return true;
  return false;
}

export function isOpenNow(hours: ShopHours[], now: Date = new Date()): boolean {
  return isOpenAt(hours, now);
}

/**
 * When the current opening period ends. Returns null if the shop is closed now, or if it is
 * open around the clock for the whole week (no closing time).
 */
export function closesAt(hours: ShopHours[], now: Date = new Date()): Date | null {
  if (!isOpenAt(hours, now)) return null;
  const { dow, minutes, midnightMs } = manilaClock(now);

  // Which day's span are we in? Prefer yesterday's overnight span if it covers now.
  let dayOffset = 0;
  let span = spanFor(hours, dow);
  const y = spanFor(hours, dow - 1);
  if (y && minutes + 1440 >= y.open && minutes + 1440 < y.close) {
    dayOffset = -1;
    span = y;
  }
  if (!span) return null;

  // Follow back-to-back spans (e.g. 24-hour days) up to a week.
  let endAbs = dayOffset * 1440 + span.close; // minutes from today's midnight
  for (let i = 0; i < 8; i++) {
    const nextDayOffset = Math.floor(endAbs / 1440);
    const next = spanFor(hours, dow + nextDayOffset);
    if (next && nextDayOffset * 1440 + next.open === endAbs && next.close > next.open) {
      endAbs = nextDayOffset * 1440 + next.close;
      continue;
    }
    return new Date(midnightMs + endAbs * 60_000);
  }
  return null; // open 24/7
}

/** Next moment the shop opens (within 7 days), or null. */
export function nextOpening(hours: ShopHours[], now: Date = new Date()): Date | null {
  const { dow, minutes, midnightMs } = manilaClock(now);
  for (let offset = 0; offset <= 7; offset++) {
    const span = spanFor(hours, dow + offset);
    if (!span) continue;
    if (offset === 0 && span.open <= minutes) continue;
    return new Date(midnightMs + (offset * 1440 + span.open) * 60_000);
  }
  return null;
}

export function isOpen24Hours(hours: ShopHours[], dow: number): boolean {
  const s = spanFor(hours, dow);
  return !!s && s.close - s.open === 1440;
}

function clockLabel(date: Date): string {
  const { minutes } = manilaClock(date);
  return formatTime12(`${Math.floor(minutes / 60)}:${minutes % 60}`);
}

export interface OpenStatus {
  isOpen: boolean;
  /** "Open · Closes 9 PM", "Open 24 hours", "Closed · Opens 7 AM", "Closed · Opens Mon 8 AM". */
  label: string;
  closesAt: Date | null;
}

export function openStatus(hours: ShopHours[], now: Date = new Date()): OpenStatus {
  if (!hours.length) return { isOpen: false, label: "Hours not listed", closesAt: null };
  if (isOpenAt(hours, now)) {
    const end = closesAt(hours, now);
    if (!end) return { isOpen: true, label: "Open 24 hours", closesAt: null };
    return { isOpen: true, label: `Open · Closes ${clockLabel(end)}`, closesAt: end };
  }
  const next = nextOpening(hours, now);
  if (!next) return { isOpen: false, label: "Closed", closesAt: null };
  const sameDay = manilaClock(next).dow === manilaClock(now).dow && next.getTime() - now.getTime() < DAY_MS;
  const day = sameDay ? "" : `${DAY_NAMES[manilaClock(next).dow]} `;
  return { isOpen: false, label: `Closed · Opens ${day}${clockLabel(next)}`, closesAt: null };
}

/** Human-readable hours for one day: "7 AM – 9 PM", "7 AM – 2 AM", "Open 24 hours", "Closed". */
export function formatDayHours(hours: ShopHours[], dow: number): string {
  const row = hours.find((h) => h.day_of_week === dow);
  if (!row || row.is_closed || !row.open_time || !row.close_time) return "Closed";
  if (isOpen24Hours(hours, dow)) return "Open 24 hours";
  return `${formatTime12(row.open_time)} – ${formatTime12(row.close_time)}`;
}
