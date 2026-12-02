import { describe, expect, it } from "vitest";

import { templateDtoSchema } from "../print-config-dtos";
import { toPrintConfig } from "../print-config-mappers";
import { templateDto } from "./fixtures";

// kltn-docs 01 §4.10 (2026-12-02): `printColor` replaced `colorMode` and `maxColors`. A BE from before the change, and
// a template frozen in an approved design's snapshot, still send the old shape: it reads as "In màu".
describe("a template in the shape from before printColor", () => {
  const old = (() => {
    const { printColor: _gone, ...rest } = templateDto();
    return { ...rest, colorMode: "CMYK", maxColors: 4 };
  })();

  it("parses with printColor FULL_COLOR and drops the old fields", () => {
    const dto = templateDtoSchema.parse(old);
    expect(dto.printColor).toBe("FULL_COLOR");
    expect(dto).not.toHaveProperty("colorMode");
    expect(dto).not.toHaveProperty("maxColors");
  });

  it("still makes a print configuration the studio can open", () => {
    const config = toPrintConfig({
      template: templateDtoSchema.parse(old),
      product: { slug: "ly", title: "Ly", status: "PUBLISHED" },
      variantStatus: "ACTIVE",
      hasCartonSpec: true,
    });
    expect(config.template.printColor).toBe("FULL_COLOR");
  });
});
