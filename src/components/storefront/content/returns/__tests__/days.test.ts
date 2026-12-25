import { afterEach, describe, expect, it, vi } from "vitest";

import { dayAfter, isNear, namedDayAfter, readDay, shift, today } from "../days";

describe("days", () => {
  afterEach(() => vi.useRealTimers());

  it("counts from the day after the goods came, over the end of a month and of a year", () => {
    expect(dayAfter("2026-12-24", 1)).toBe("25/12");
    expect(namedDayAfter("2026-12-24", 7)).toBe("thứ Năm, 31/12");
    expect(namedDayAfter("2026-12-27", 7)).toBe("Chủ nhật, 03/01");
    expect(shift("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("knows the day it is in Vietnam, not the browser's", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T17:30:00Z") });
    expect(today()).toBe("2026-12-25");
  });

  it.each([
    ["24/12/2026", "2026-12-24"],
    [" 4-1-2027 ", "2027-01-04"],
    ["24122026", "2026-12-24"],
    ["31/02/2026", null],
    ["12/24/2026", null],
    ["24/12", null],
    ["", null],
  ])("reads %j as %j", (text, day) => {
    expect(readDay(text)).toBe(day);
  });

  it("takes no delivery further than a year off", () => {
    expect(isNear("2025-12-24", "2026-12-24")).toBe(true);
    expect(isNear("2028-01-01", "2026-12-24")).toBe(false);
  });
});
