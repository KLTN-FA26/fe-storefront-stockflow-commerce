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
  it("keeps a real range as a range", () => {
    expect(batchWindow({ windowStart: "2026-12-15", windowEnd: "2026-12-20" })).toBe(
      "15/12/2026 – 20/12/2026",
    );
  });
  it("says nothing is set without a window", () => {
    expect(batchWindow({ windowStart: null, windowEnd: null })).toBe("Chưa xác định");
  });
});
