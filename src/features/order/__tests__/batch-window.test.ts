import { describe, expect, it } from "vitest";

import { batchWindow } from "../contract-labels";

// Kế hoạch 2 §B: a batch Sales set with one day is a deadline ("Giao chậm nhất"); a contract drawn
// up with a real range still reads as the range.
describe("batchWindow", () => {
  it("reads one day as the latest delivery day", () => {
    expect(batchWindow({ windowStart: "2026-12-15", windowEnd: "2026-12-15" })).toBe(
      "Giao chậm nhất 15/12/2026",
    );
  });
  it("keeps a real range as a range, its year said once", () => {
    expect(batchWindow({ windowStart: "2026-12-15", windowEnd: "2026-12-20" })).toBe(
      "15/12 – 20/12/2026",
    );
    // Over a new year each day needs its own.
    expect(batchWindow({ windowStart: "2026-12-28", windowEnd: "2027-01-03" })).toBe(
      "28/12/2026 – 03/01/2027",
    );
  });
  it("says nothing is set without a window", () => {
    expect(batchWindow({ windowStart: null, windowEnd: null })).toBe("Chưa xác định");
  });
});
