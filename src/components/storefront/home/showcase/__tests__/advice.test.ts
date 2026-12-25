import { describe, expect, it } from "vitest";

import type { PrintFacts, PrintLayout, PrintMethodFact } from "../../data/print-facts";
import { adviceOn } from "../advice";

const method = (
  name: string,
  minQuantity: number | undefined,
  leadTimeDays: number | undefined,
  offers: Readonly<Record<string, readonly PrintLayout[]>>,
): PrintMethodFact => ({
  code: name,
  name,
  maxColours: 3,
  whiteInk: true,
  minQuantity,
  leadTimeDays,
  offers: Object.entries(offers).flatMap(([productTypeCode, layouts]) =>
    layouts.map((layout) => ({ productTypeCode, layout })),
  ),
});
const facts = (...methods: PrintMethodFact[]): PrintFacts => ({
  asOf: "",
  methods,
  productTypes: [],
});

/** A paper cup is screen printed on one side only; round it goes a press that asks for more pieces. */
const PRESSES = facts(
  method("In lụa", 1000, 5, { CUP: ["ONE_SIDE"], BAG: ["ONE_SIDE", "TWO_SIDES"] }),
  method("In offset", 10000, 10, { CUP: ["FULL_WRAP"], BAG: ["ONE_SIDE", "FULL_WRAP"] }),
  method("In flexo", 5000, 7, { CUP: ["FULL_WRAP"], BAG: ["ONE_SIDE", "FULL_WRAP"] }),
);

describe("which methods are advised for a quantity", () => {
  it("names those that print the product in its layout and whose usual quantity is reached", () => {
    expect(adviceOn(PRESSES, "BAG", "ONE_SIDE", 1000)).toBe(
      "Với 1.000 cái in một mặt, nên chọn in lụa, khoảng 5 ngày làm việc.",
    );
    expect(adviceOn(PRESSES, "BAG", "ONE_SIDE", 5000)).toBe(
      "Với 5.000 cái in một mặt, nên chọn in lụa hoặc in flexo, khoảng 5 đến 7 ngày làm việc.",
    );
    expect(adviceOn(PRESSES, "BAG", "ONE_SIDE", 10000)).toBe(
      "Với 10.000 cái in một mặt, nên chọn in lụa, in offset hoặc in flexo, khoảng 5 đến 10 ngày làm việc.",
    );
    expect(adviceOn(PRESSES, "CUP", "FULL_WRAP", 5000)).toBe(
      "Với 5.000 cái in quấn quanh thân, nên chọn in flexo, khoảng 7 ngày làm việc.",
    );
  });

  it("says from how many pieces a layout begins, and what fewer are enough for", () => {
    expect(adviceOn(PRESSES, "CUP", "FULL_WRAP", 1000)).toBe(
      "In quấn quanh thân nên đặt từ 5.000 cái. Với 1.000 cái, nên chọn in lụa một mặt, khoảng 5 ngày làm việc.",
    );
    // The nearest to what was chosen: two sides rather than one.
    expect(adviceOn(PRESSES, "BAG", "FULL_WRAP", 1000)).toBe(
      "In quấn quanh thân nên đặt từ 5.000 cái. Với 1.000 cái, nên chọn in lụa hai mặt, khoảng 5 ngày làm việc.",
    );
    expect(adviceOn(PRESSES, "CUP", "FULL_WRAP", 500)).toBe(
      "In quấn quanh thân nên đặt từ 5.000 cái.",
    );
  });

  it("says no more than the configuration does", () => {
    expect(adviceOn(null, "CUP", "ONE_SIDE", 1000)).toBeNull();
    expect(adviceOn(PRESSES, "BOX", "ONE_SIDE", 1000)).toBeNull();
    expect(adviceOn(PRESSES, "CUP", "TWO_SIDES", 1000)).toBeNull();
    const silent = facts(method("In lụa", undefined, 5, { CUP: ["ONE_SIDE"] }));
    expect(adviceOn(silent, "CUP", "ONE_SIDE", 1000)).toBeNull();
    // Without the days of one of them, how long it takes is not known.
    const some = facts(
      method("In lụa", 1000, 5, { CUP: ["ONE_SIDE"] }),
      method("Flexo", 1000, undefined, { CUP: ["ONE_SIDE"] }),
    );
    expect(adviceOn(some, "CUP", "ONE_SIDE", 1000)).toBe(
      "Với 1.000 cái in một mặt, nên chọn in lụa hoặc in Flexo.",
    );
  });
});
