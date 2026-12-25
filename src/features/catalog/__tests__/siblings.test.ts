import { describe, expect, it } from "vitest";

import { siblingAxes } from "../siblings";

import type { CatalogSibling } from "../types";

const option = (axisCode: string, axisName: string, valueCode: string, label: string) => ({
  axisCode,
  axisName,
  valueCode,
  label,
});
const size = (code: string) => option("SIZE", "Dung tích", code, code.toLowerCase());
const color = (code: string) => option("COLOR", "Màu", code, code === "W" ? "Trắng" : "Kraft");

let made = 0;
const sibling = (sku: string, more: Partial<CatalogSibling> = {}): CatalogSibling => ({
  variantId: `7c1f0a00-0000-4000-8000-${String(++made).padStart(12, "0")}`,
  sku,
  slug: sku.toLowerCase(),
  ...more,
});
const W8 = sibling("8-W", { options: [size("8OZ"), color("W")] });
const K8 = sibling("8-K", { options: [size("8OZ"), color("K")] });
const W12 = sibling("12-W", { options: [size("12OZ"), color("W")] });

/** Every axis as "name: label → the page it opens", the one shown in brackets. */
const read = (siblings: CatalogSibling[], shown: CatalogSibling, productName = "Ly giấy") =>
  siblingAxes({ siblings, slug: shown.slug, productName }).map(
    ({ name, choices }) =>
      `${name}: ${choices
        .map(({ label, sibling: to, current }) => (current ? `[${label}]` : `${label} → ${to.sku}`))
        .join(", ")}`,
  );

describe("siblingAxes (BE #493 options, 13 BR-19)", () => {
  it("leads axis by axis to the variant otherwise most like the one shown", () => {
    expect(read([W8, K8, W12], W8)).toEqual([
      "Dung tích: [8oz], 12oz → 12-W",
      "Màu: [Trắng], Kraft → 8-K",
    ]);
    // There is no 12oz kraft: the 12oz there is, and back from it the 8oz kraft.
    expect(read([W8, K8, W12], K8)).toEqual([
      "Dung tích: [8oz], 12oz → 12-W",
      "Màu: Trắng → 8-W, [Kraft]",
    ]);
    expect(read([W8, K8, W12], W12)).toEqual([
      "Dung tích: 8oz → 8-W, [12oz]",
      "Màu: [Trắng], Kraft → 8-K",
    ]);
  });

  it("leaves out an axis they are all alike on", () => {
    expect(read([W8, K8], W8)).toEqual(["Màu: [Trắng], Kraft → 8-K"]);
  });

  it("offers nothing for a product with one variant, or a variant that is not among them", () => {
    expect(read([W8], W8)).toEqual([]);
    expect(read([W8, K8], sibling("OTHER"))).toEqual([]);
  });

  it("tells variants without axes apart by their sizes, the small one first", () => {
    const large = sibling("CUP-PP-700ML");
    const small = sibling("CUP-PP-500ML");
    expect(read([large, small], large)).toEqual(["Cỡ: 500ml → CUP-PP-500ML, [700ml]"]);
  });

  it("tells them apart by name where a size does not, or where one of them misses an axis", () => {
    const glossy = sibling("LY-A", { name: "Ly giấy bóng" });
    const matt = sibling("LY-B", { name: "Ly giấy mờ" });
    expect(read([glossy, matt], glossy)).toEqual(["Quy cách: [bóng], mờ → LY-B"]);
    expect(read([W8, sibling("LY-C", { name: "Ly giấy lạ" })], W8)).toEqual([
      "Quy cách: [8-W], lạ → LY-C",
    ]);
  });
});
