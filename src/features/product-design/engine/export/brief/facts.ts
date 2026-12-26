import { isCylindricalCup, medianStretch } from "../../surfaces/cup";
import type { PrintSurface } from "../../surfaces/types";
import type { CustomizationTemplate } from "../../template/schema";

// The product facts the design brief states on its overview: the stock, the size, the cup wall's artwork form.

export const mm = (value: number) => (Math.round(value * 10) / 10).toLocaleString("vi-VN");

export function dimensionsOf(template: CustomizationTemplate): string {
  const { model } = template;
  if (model.kind === "parametric-cup") {
    return `Miệng Ø${mm(model.topDiameterMm)} · đáy Ø${mm(model.bottomDiameterMm)} · cao ${mm(model.heightMm)} mm; dải in cách miệng ${mm(model.bandTopOffsetMm)} mm, cách đáy ${mm(model.bandBottomOffsetMm)} mm`;
  }
  if (model.kind === "parametric-bag") {
    return `Rộng ${mm(model.widthMm)} · hông ${mm(model.gussetMm)} · cao ${mm(model.heightMm)} mm; gấp miệng ${mm(model.topFoldMm)} mm, cách đáy ${mm(model.bottomMarginMm)} mm`;
  }
  if (model.kind === "parametric-box") {
    return `Rộng ${mm(model.widthMm)} · sâu ${mm(model.depthMm)} · cao ${mm(model.heightMm)} mm`;
  }
  return "Theo mô hình của mẫu";
}

/**
 * What the producer must know of a tapered cup's print file (BE `PrintArtwork`, owner decision N1): a rectangle along
 * the wall's median circumference that the shop bends to the cone in prepress (RECT_MEDIAN), or the unrolled wall's
 * sector printed flat and formed into the cup (FLAT_DEVELOPED). A straight cup, a bag or a box has one form: null.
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
  return `Chữ nhật ${mm(width)} × ${mm(height)} mm theo đường giữa thân ly: xưởng in tự bẻ cong theo thân ly côn khi chế bản. Lên ly, phần gần miệng to hơn khoảng ${topPct}%, gần đáy nhỏ hơn khoảng ${bottomPct}%.`;
}
