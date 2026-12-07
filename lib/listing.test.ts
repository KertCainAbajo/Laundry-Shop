import { describe, expect, it } from "vitest";
import { isOpen24Text, normalizeHours, parseHoursText, parseRating, servicesFromText } from "./listing";

describe("parseRating", () => {
  it("reads rating and review count", () => {
    expect(parseRating("4.8 (4)")).toEqual({ rating: 4.8, count: 4 });
    expect(parseRating("5.0 (12)")).toEqual({ rating: 5, count: 12 });
    expect(parseRating("4.5")).toEqual({ rating: 4.5, count: null });
  });
  it("ignores empty or odd values", () => {
    expect(parseRating("")).toBeNull();
    expect(parseRating(null)).toBeNull();
    expect(parseRating("great")).toBeNull();
    expect(parseRating("7.5 (3)")).toBeNull();
  });
});

describe("servicesFromText", () => {
  it("detects services", () => {
    expect(servicesFromText("Self-service, drop-off from P25/kg")).toMatchObject({ selfService: true, dropoff: true, pickupDelivery: false });
    expect(servicesFromText("Pickup & delivery; P20/kg")).toMatchObject({ pickupDelivery: true });
    expect(servicesFromText("Wash-dry-fold, wash-dry-press, handwash, dry cleaning")).toMatchObject({ dryCleaning: true, ironing: true, dropoff: true });
    expect(servicesFromText("Self-service laundromat")).toMatchObject({ selfService: true, dryCleaning: false });
    expect(servicesFromText("")).toMatchObject({ selfService: false, pickupDelivery: false, dryCleaning: false });
  });
});

describe("hours text", () => {
  it("recognises 24 hours", () => {
    expect(isOpen24Text("24/7")).toBe(true);
    expect(isOpen24Text("24 hours")).toBe(true);
    expect(isOpen24Text("Mo-Su 07:00-19:00")).toBe(false);
  });
  it("normalizes plain text to OSM style", () => {
    expect(normalizeHours("Mon-Sat 8am-5pm; closed Sun")).toBe("Mo-Sa 08:00-17:00");
    expect(normalizeHours("Mon-Fri 7am-9pm; Sat-Sun 7am-10pm")).toBe("Mo-Fr 07:00-21:00; Sa-Su 07:00-22:00");
    expect(normalizeHours("8am-10pm daily")).toBe("Mo-Su 08:00-22:00");
    expect(normalizeHours("7am-8pm")).toBe("07:00-20:00");
    expect(normalizeHours("24 hours")).toBe("24/7");
    expect(normalizeHours("Mo-Su 07:00-19:00")).toBe("Mo-Su 07:00-19:00");
    expect(normalizeHours("12pm-12am")).toBe("12:00-00:00");
  });
  it("parses into weekly rows", () => {
    const rows = parseHoursText("Mon-Sat 8am-5pm; closed Sun")!;
    expect(rows[0]).toEqual({ d: 0, open: null, close: null, closed: true });
    expect(rows[1]).toEqual({ d: 1, open: "08:00", close: "17:00", closed: false });
    expect(parseHoursText("Mo-Fr 09:00-18:00, Sa 10:00-17:00")![6]).toMatchObject({ open: "10:00", close: "17:00" });
    expect(parseHoursText("07:00 - 22:30")![3]).toMatchObject({ open: "07:00", close: "22:30" });
    expect(parseHoursText("24/7")![2]).toMatchObject({ open: "00:00", close: "00:00", closed: false });
  });
  it("refuses unclear hours", () => {
    expect(parseHoursText("Mo-Sa 08:30-05:00")).toBeNull(); // 20.5 h: typo for 17:00
    expect(parseHoursText("by appointment")).toBeNull();
    expect(parseHoursText("")).toBeNull();
  });
});
