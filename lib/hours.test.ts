import { describe, expect, it } from "vitest";
import type { ShopHours } from "@/types";
import { closesAt, formatDayHours, isOpenNow, nextOpening, openStatus } from "./hours";

/** Manila wall-clock time → Date. 2026-12-06 is a Sunday, 2026-12-07 a Monday. */
const manila = (iso: string) => new Date(`${iso}+08:00`);

const everyDay = (open: string, close: string, closedDays: number[] = []): ShopHours[] =>
  Array.from({ length: 7 }, (_, d) => ({
    day_of_week: d,
    open_time: open,
    close_time: close,
    is_closed: closedDays.includes(d),
  }));

describe("isOpenNow", () => {
  const regular = everyDay("07:00", "21:00");

  it("is open during normal hours", () => {
    expect(isOpenNow(regular, manila("2026-12-07T07:00:00"))).toBe(true);
    expect(isOpenNow(regular, manila("2026-12-07T20:59:00"))).toBe(true);
  });
  it("is closed outside normal hours (close time is exclusive)", () => {
    expect(isOpenNow(regular, manila("2026-12-07T06:59:00"))).toBe(false);
    expect(isOpenNow(regular, manila("2026-12-07T21:00:00"))).toBe(false);
  });
  it("respects closed days", () => {
    const closedSunday = everyDay("08:00", "18:00", [0]);
    expect(isOpenNow(closedSunday, manila("2026-12-06T12:00:00"))).toBe(false);
    expect(isOpenNow(closedSunday, manila("2026-12-07T12:00:00"))).toBe(true);
  });
  it("handles closing after midnight", () => {
    const late = everyDay("07:00", "02:00");
    expect(isOpenNow(late, manila("2026-12-07T23:30:00"))).toBe(true);
    expect(isOpenNow(late, manila("2026-12-08T01:30:00"))).toBe(true); // still Monday's hours
    expect(isOpenNow(late, manila("2026-12-08T02:00:00"))).toBe(false);
    expect(isOpenNow(late, manila("2026-12-08T05:00:00"))).toBe(false);
  });
  it("uses yesterday's overnight hours even if today is a closed day", () => {
    const late = everyDay("07:00", "02:00", [1]); // closed Monday
    expect(isOpenNow(late, manila("2026-12-07T01:00:00"))).toBe(true); // Sunday night run-over
    expect(isOpenNow(late, manila("2026-12-07T12:00:00"))).toBe(false);
  });
  it("does not use a closed yesterday's overnight hours", () => {
    const late = everyDay("07:00", "02:00", [0]); // closed Sunday
    expect(isOpenNow(late, manila("2026-12-07T01:00:00"))).toBe(false);
  });
  it("handles closing at midnight", () => {
    const toMidnight = everyDay("10:00", "00:00");
    expect(isOpenNow(toMidnight, manila("2026-12-07T23:59:00"))).toBe(true);
    expect(isOpenNow(toMidnight, manila("2026-12-08T00:00:00"))).toBe(false);
  });
  it("handles 24-hour shops", () => {
    const allDay = everyDay("00:00", "00:00");
    expect(isOpenNow(allDay, manila("2026-12-07T03:00:00"))).toBe(true);
  });
  it("uses Manila time regardless of the machine's zone", () => {
    // 13:30 UTC = 21:30 Manila → closed.
    expect(isOpenNow(regular, new Date("2026-12-07T13:30:00Z"))).toBe(false);
    // 00:30 UTC = 08:30 Manila → open.
    expect(isOpenNow(regular, new Date("2026-12-07T00:30:00Z"))).toBe(true);
  });
  it("is closed when no hours are listed", () => {
    expect(isOpenNow([], manila("2026-12-07T12:00:00"))).toBe(false);
  });
});

describe("closesAt", () => {
  it("returns today's closing time", () => {
    const end = closesAt(everyDay("07:00", "21:00"), manila("2026-12-07T10:00:00"));
    expect(end?.toISOString()).toBe(manila("2026-12-07T21:00:00").toISOString());
  });
  it("returns null when closed", () => {
    expect(closesAt(everyDay("07:00", "21:00"), manila("2026-12-07T22:00:00"))).toBeNull();
  });
  it("returns the next day's time for after-midnight closing", () => {
    const late = everyDay("07:00", "02:00");
    expect(closesAt(late, manila("2026-12-07T22:00:00"))?.toISOString()).toBe(
      manila("2026-12-08T02:00:00").toISOString(),
    );
    // After midnight, still inside Monday's hours.
    expect(closesAt(late, manila("2026-12-08T01:00:00"))?.toISOString()).toBe(
      manila("2026-12-08T02:00:00").toISOString(),
    );
  });
  it("returns midnight for shops closing at 00:00", () => {
    expect(closesAt(everyDay("10:00", "00:00"), manila("2026-12-07T15:00:00"))?.toISOString()).toBe(
      manila("2026-12-08T00:00:00").toISOString(),
    );
  });
  it("returns null for 24/7 shops", () => {
    expect(closesAt(everyDay("00:00", "00:00"), manila("2026-12-07T15:00:00"))).toBeNull();
  });
  it("finds the end of a run of 24-hour days", () => {
    // 24 hours every day except Saturday (closed).
    const hrs = everyDay("00:00", "00:00", [6]);
    expect(closesAt(hrs, manila("2026-12-09T15:00:00"))?.toISOString()).toBe(
      manila("2026-12-12T00:00:00").toISOString(), // Saturday 00:00
    );
  });
});

describe("labels", () => {
  it("builds the status label", () => {
    const hrs = everyDay("07:00", "21:00", [0]);
    expect(openStatus(hrs, manila("2026-12-07T10:00:00")).label).toBe("Open · Closes 9 PM");
    expect(openStatus(hrs, manila("2026-12-07T05:00:00")).label).toBe("Closed · Opens 7 AM");
    expect(openStatus(hrs, manila("2026-12-05T22:00:00")).label).toBe("Closed · Opens Mon 7 AM");
    expect(openStatus(everyDay("00:00", "00:00"), manila("2026-12-07T10:00:00")).label).toBe("Open 24 hours");
  });
  it("finds the next opening", () => {
    const hrs = everyDay("07:00", "21:00", [0]);
    expect(nextOpening(hrs, manila("2026-12-06T10:00:00"))?.toISOString()).toBe(
      manila("2026-12-07T07:00:00").toISOString(),
    );
  });
  it("formats a day's hours", () => {
    expect(formatDayHours(everyDay("07:30", "02:00"), 1)).toBe("7:30 AM – 2 AM");
    expect(formatDayHours(everyDay("00:00", "00:00"), 1)).toBe("Open 24 hours");
    expect(formatDayHours(everyDay("07:00", "21:00", [3]), 3)).toBe("Closed");
  });
});

describe("arrivalWarning", async () => {
  const { arrivalWarning } = await import("./arrival");
  const hrs = everyDay("07:00", "21:00");
  it("is null when open on arrival", () => {
    expect(arrivalWarning(hrs, manila("2026-12-07T12:00:00"), 600)).toBeNull();
  });
  it("warns when the shop closes before arrival", () => {
    expect(arrivalWarning(hrs, manila("2026-12-07T20:55:00"), 600)).toMatch(/^Closes at 9 PM — before you arrive/);
  });
  it("warns when closed on arrival", () => {
    expect(arrivalWarning(hrs, manila("2026-12-07T22:00:00"), 600)).toBe("Closed when you arrive · Opens 7 AM.");
  });
});
