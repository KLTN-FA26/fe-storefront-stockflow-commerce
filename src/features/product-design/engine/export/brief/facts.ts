import { isCylindricalCup, medianStretch } from "../../surfaces/cup";
import type { PrintSurface } from "../../surfaces/types";
import type { CustomizationTemplate, MaterialKind } from "../../template/schema";

// The product facts the design brief states on its overview: the stock, the size, the cup wall's artwork form.

/**
 * The stock as the brief names it - a description only: the producer chooses inks and builds the print file, so no
 * printing advice (white underlay, no white ink…) goes with it (kltn-docs 12 §3, owner decision 2026-12-02).
 */
export const MATERIALS: Record<MaterialKind, string> = {
  "paper-white": "Giấy trắng",
  kraft: "Giấy kraft",
  "kraft-brown": "Giấy kraft nâu",
  "kraft-white": "Giấy kraft trắng",
  "pet-clear": "Nhựa PET",
  pp: "Nhựa PP",
};

export const mm = (value: number) => (Math.round(value * 10) / 10).toLocaleString("vi-VN");

export function dimensionsOf(template: CustomizationTemplate): string {
  const { model } = template;
  if (model.kind === "parametric-cup") {
    return `Miệng Ø${mm(model.topDiameterMm)} · đáy Ø${mm(model.bottomDiameterMm)} · cao ${mm(model.heightMm)} mm; dải in cách miệng ${mm(model.bandTopOffsetMm)} mm, cách đáy ${mm(model.bandBottomOffsetMm)} mm`;
  }
  if (model.kind === "parametric-bag") {
    return `Rộng ${mm(model.widthMm)} · hông ${mm(model.gussetMm)} · cao ${mm(model.heightMm)} mm; gấp miệng ${mm(model.topFoldMm)} mm, cách đáy ${mm(model.bottomMarginMm)} mm`;
  }
  return "Theo mô hình của mẫu";
}

/**
 * What the producer must know of a tapered cup's print file (BE `PrintArtwork`, owner decision N1): a rectangle along
 * the wall's median circumference that the shop bends to the cone in prepress (RECT_MEDIAN), or the unrolled wall's
 * sector printed flat and formed into the cup (FLAT_DEVELOPED). A straight cup or a bag has one form: null.
 */
export function artworkFormOf(
  template: CustomizationTemplate,
  surface: PrintSurface | undefined,
): string | null {
  const { model } = template;
  if (model.kind !== "parametric-cup" || isCylindricalCup(model) || !surface) return null;
  if (surface.kind === "sector") {
    return "Hình quạt trải phẳng của thân ly: in trên tờ phẳng rồi cuốn thành ly, không bẻ cong thêm.";
  }
  const { topPct, bottomPct } = medianStretch(model);
  const width = surface.uRange[1] - surface.uRange[0];
  const height = surface.vRange[1] - surface.vRange[0];
  return `Chữ nhật ${mm(width)} × ${mm(height)} mm theo đường giữa thân ly: nhà in tự bẻ cong theo thân ly côn khi chế bản. Lên ly, phần gần miệng to hơn khoảng ${topPct}%, gần đáy nhỏ hơn khoảng ${bottomPct}%.`;
}
