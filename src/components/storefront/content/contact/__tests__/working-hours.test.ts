import { describe, expect, it, vi } from "vitest";

import { FACTS } from "@/content/facts";

import { hoursAt, HOURS_NOW } from "../working-hours";

/** 21/12/2026 is a Monday. */
const inVietnam = (day: number, clock: string) => Date.parse(`2026-12-${day}T${clock}+07:00`);

describe("the working hours", () => {
  it("are those the site states", () => {
    expect(FACTS).toMatchObject({ chatDays: "thứ Hai đến thứ Bảy", chatHours: "08:00–17:30" });
  });

  it.each([
    [21, "07:59:59", "out"],
    [21, "08:00:00", "in"],
    [21, "17:29:59", "in"],
    [21, "17:30:00", "out"],
    [26, "12:00:00", "in"],
    [27, "12:00:00", "out"],
  ] as const)("on %i December at %s: %s", (day, clock, hours) => {
    expect(hoursAt(inVietnam(day, clock))).toBe(hours);
  });

  it("are counted in Vietnam, wherever the reader is", () => {
    // Sunday evening in London is Monday morning here.
    expect(hoursAt(Date.parse("2026-12-20T23:30:00Z"))).toBe("out");
    expect(hoursAt(Date.parse("2026-12-21T01:30:00Z"))).toBe("in");
  });

  it("come out the same in the script the page is served with", () => {
    const told = vi.spyOn(Date, "now");
    const start = inVietnam(21, "00:00:00");
    for (let quarter = 0; quarter < 7 * 24 * 4; quarter += 1) {
      const now = start + quarter * 15 * 60_000;
      told.mockReturnValue(now);
      expect(new Function(`return ${HOURS_NOW}`)()).toBe(hoursAt(now));
    }
    told.mockRestore();
  });
});
