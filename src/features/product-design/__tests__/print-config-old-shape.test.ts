import { describe, expect, it } from "vitest";

import { templateDtoSchema } from "../print-config-dtos";
import { toPrintConfig } from "../print-config-mappers";
import { templateDto } from "./fixtures";

// FE-02 §5 (BE feat/design-print-methods): `printColor` (In màu / Chỉ in đen) is gone - the colour limit comes from the
// chosen print option. A BE from before the change, and a template frozen in an approved design's snapshot, may still
// send it (or the older `colorMode` / `maxColors`): the template reads without them.
describe("a template in an older shape", () => {
  const old = { ...templateDto(), printColor: "BLACK_ONLY", colorMode: "CMYK", maxColors: 4 };

  it("parses and drops printColor and the older fields", () => {
    const dto = templateDtoSchema.parse(old);
    expect(dto).not.toHaveProperty("printColor");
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
    expect(config.template).not.toHaveProperty("printColor");
  });
});
