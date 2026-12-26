import { describe, expect, it } from "vitest";

import { printLayoutName } from "./print-layout";

describe("printLayoutName", () => {
  it("names a layout by its sides, and a box's by the faces that print", () => {
    const names = (kind?: string) =>
      ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"].map((layout) => printLayoutName(layout, kind));
    expect(names()).toEqual(["Một mặt", "Hai mặt", "Quấn quanh thân"]);
    expect(names("parametric-bag")).toEqual(names());
    expect(names("parametric-box")).toEqual(["Mặt nắp", "Mặt nắp và mặt trước", "Cả sáu mặt"]);
  });

  it("shows a layout it does not know as it is", () => {
    expect(printLayoutName("THREE_SIDES", "parametric-box")).toBe("THREE_SIDES");
  });
});
