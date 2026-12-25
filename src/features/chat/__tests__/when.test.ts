import { describe, expect, it } from "vitest";

import { dayLine, dayMonth, expectedAt, rowTime, sameDay } from "../when";

// Friday 25/12/2026, 09:00 in Vietnam.
const NOW = new Date("2026-12-25T02:00:00Z");

describe("days and hours as one says them of a talk", () => {
  it("gives a row the hour today, then the day, then the date, with its year once it is another one", () => {
    expect(rowTime("2026-12-25T01:05:00Z", NOW)).toBe("08:05");
    expect(rowTime("2026-12-24T03:00:00Z", NOW)).toBe("Hôm qua");
    expect(rowTime("2026-12-21T03:00:00Z", NOW)).toBe("Thứ Hai");
    expect(rowTime("2026-12-18T03:00:00Z", NOW)).toBe("18/12");
    expect(rowTime("2025-12-18T03:00:00Z", NOW)).toBe("18/12/2025");
  });

  it("opens a day of the talk with its name and date", () => {
    expect(dayLine("2026-12-25T01:00:00Z", NOW)).toBe("Hôm nay");
    expect(dayLine("2026-12-21T03:00:00Z", NOW)).toBe("Thứ Hai, 21/12");
  });

  it("counts days in Vietnam, not in UTC", () => {
    // 23:30 and 00:30 there are the same day here.
    expect(sameDay("2026-12-24T16:30:00Z", "2026-12-24T17:30:00Z")).toBe(false);
    expect(dayMonth("2026-12-24T17:30:00Z", NOW)).toBe("25/12");
  });

  it("says by when we answer, always with the day", () => {
    expect(expectedAt("2026-12-25T04:00:00Z", NOW)).toBe("11:00 hôm nay");
    expect(expectedAt("2026-12-26T01:00:00Z", NOW)).toBe("08:00 ngày mai");
    expect(expectedAt("2026-12-28T01:00:00Z", NOW)).toBe("08:00 Thứ Hai, 28/12");
  });
});
