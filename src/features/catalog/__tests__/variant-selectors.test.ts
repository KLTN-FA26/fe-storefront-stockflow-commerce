import { describe, expect, it } from "vitest";

import { attributeText } from "../selectors";
import type { CatalogAttribute } from "../types";

describe("attributeText", () => {
  const attr = (more: Partial<CatalogAttribute>): CatalogAttribute => ({
    code: "A",
    name: "A",
    ...more,
  });

  it("writes a descriptive attribute by its data type", () => {
    expect(attributeText(attr({ values: ["Giấy", "PE"] }))).toBe("Giấy, PE");
    expect(attributeText(attr({ text: "2 lớp" }))).toBe("2 lớp");
    expect(attributeText(attr({ number: 1000, unit: "ml" }))).toBe("1.000 ml");
    expect(attributeText(attr({ number: 0 }))).toBe("0");
    expect(attributeText(attr({ bool: true }))).toBe("Có");
    expect(attributeText(attr({ bool: false }))).toBe("Không");
    expect(attributeText(attr({}))).toBe("");
  });
});
