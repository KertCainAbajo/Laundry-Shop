import { describe, expect, it } from "vitest";
import { formatDistance, formatDuration, formatKm, splitPhones, telHref, formatPeso, formatPrice, formatTime12 } from "./format";

describe("formatKm", () => {
  it("shows shop distances in km with one decimal", () => {
    expect(formatKm(390)).toBe("0.4 km");
    expect(formatKm(20)).toBe("0.1 km");
    expect(formatKm(2549)).toBe("2.5 km");
    expect(formatKm(12400)).toBe("12 km");
  });
});

describe("formatDistance", () => {
  it("shows metres under 1 km", () => {
    expect(formatDistance(0)).toBe("0 m");
    expect(formatDistance(47)).toBe("45 m");
    expect(formatDistance(348)).toBe("350 m");
    expect(formatDistance(994)).toBe("990 m");
  });
  it("rounds 995–999 m up to 1 km", () => {
    expect(formatDistance(998)).toBe("1 km");
  });
  it("shows km with one decimal under 10 km", () => {
    expect(formatDistance(1000)).toBe("1 km");
    expect(formatDistance(1200)).toBe("1.2 km");
    expect(formatDistance(1249)).toBe("1.2 km");
    expect(formatDistance(9940)).toBe("9.9 km");
  });
  it("shows whole km from 10 km", () => {
    expect(formatDistance(12_400)).toBe("12 km");
  });
  it("handles bad input", () => {
    expect(formatDistance(NaN)).toBe("—");
    expect(formatDistance(-5)).toBe("—");
  });
});

describe("formatDuration", () => {
  it("shows at least 1 min", () => {
    expect(formatDuration(0)).toBe("1 min");
    expect(formatDuration(20)).toBe("1 min");
  });
  it("rounds up to whole minutes", () => {
    expect(formatDuration(61)).toBe("2 min");
    expect(formatDuration(480)).toBe("8 min");
  });
  it("shows hours", () => {
    expect(formatDuration(3600)).toBe("1 hr");
    expect(formatDuration(3900)).toBe("1 hr 5 min");
  });
  it("handles bad input", () => {
    expect(formatDuration(Infinity)).toBe("—");
  });
});

describe("prices and times", () => {
  it("formats pesos", () => {
    expect(formatPeso(25)).toBe("₱25");
    expect(formatPeso(25.5)).toBe("₱25.50");
    expect(formatPeso(1200)).toBe("₱1,200");
    expect(formatPrice(25, "kg")).toBe("₱25/kg");
  });
  it("formats 12-hour time", () => {
    expect(formatTime12("21:00")).toBe("9 PM");
    expect(formatTime12("07:30:00")).toBe("7:30 AM");
    expect(formatTime12("00:00")).toBe("12 AM");
    expect(formatTime12("12:00")).toBe("12 PM");
  });
});

describe("phones", () => {
  it("splits listings with several numbers", () => {
    expect(splitPhones("+63 920 858 24 00;+63936 728 2366")).toEqual(["+63 920 858 24 00", "+63936 728 2366"]);
    expect(splitPhones("2874080")).toEqual(["2874080"]);
    expect(splitPhones("")).toEqual([]);
    expect(splitPhones("n/a")).toEqual([]);
  });
  it("builds tel: links", () => {
    expect(telHref("+63 920 858 24 00")).toBe("tel:+639208582400");
    expect(telHref("(082) 287-6504")).toBe("tel:0822876504");
  });
});
