import { describe, expect, it } from "vitest";

import { isDarkStock, isWhiteStock } from "../engine";
import { templateDtoSchema } from "../print-config-dtos";
import { toPrintConfig } from "../print-config-mappers";
import { templateDto } from "./fixtures";

// Product owner 2026-12-20: print materials are data (the BE's `product.print_materials`). A template sends its
// material's facts beside the model; the studio reads the tone, never a list of codes, so a material added later
// needs no release here.
const configOf = (extra: Record<string, unknown>) =>
  toPrintConfig({
    template: templateDtoSchema.parse({ ...templateDto(), ...extra }),
    product: { slug: "ly", title: "Ly", status: "PUBLISHED" },
    variantStatus: "ACTIVE",
    hasCartonSpec: true,
  });

describe("a template's print material", () => {
  it("is carried as the template's stock, a code the studio never heard of included", () => {
    const material = {
      code: "kraft-black",
      name: "Kraft đen",
      tone: "DARK",
      customerNote: "Màu in sẽ tối hơn.",
    };
    const config = configOf({
      model: { ...templateDto().model, material: "kraft-black" },
      material,
    });
    expect(config.template.stock).toEqual(material);
    expect(isDarkStock(config.template)).toBe(true);
    expect(isWhiteStock(config.template)).toBe(false);
  });

  it("reads a tone it does not know as OTHER: neither white nor dark", () => {
    const config = configOf({ material: { code: "foil", name: "Giấy bạc", tone: "METALLIC" } });
    expect(config.template.stock?.tone).toBe("OTHER");
    expect(isDarkStock(config.template)).toBe(false);
  });

  it("has no stock on a template frozen before materials were data", () => {
    expect(configOf({}).template.stock).toBeUndefined();
  });
});
