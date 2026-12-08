import { describe, expect, it } from "vitest";
import { formatClock, formatHoursMinutes } from "./format";

describe("formatClock", () => {
  it("shows minutes and seconds", () => {
    expect(formatClock(50 * 60_000)).toBe("50:00");
    expect(formatClock(65_000)).toBe("01:05");
  });

  it("rounds up so the countdown never shows 00:00 too early", () => {
    expect(formatClock(400)).toBe("00:01");
    expect(formatClock(0)).toBe("00:00");
  });

  it("adds hours past one hour", () => {
    expect(formatClock(3_723_000)).toBe("1:02:03");
  });
});

describe("formatHoursMinutes", () => {
  it("shows only minutes under one hour", () => {
    expect(formatHoursMinutes(0)).toBe("0m");
    expect(formatHoursMinutes(45 * 60_000 + 59_000)).toBe("45m");
  });

  it("shows hours and padded minutes", () => {
    expect(formatHoursMinutes(65 * 60_000)).toBe("1h 05m");
  });
});
