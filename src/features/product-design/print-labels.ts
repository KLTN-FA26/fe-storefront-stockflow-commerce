import { printLayoutName } from "@/lib/domain/print-layout";
import { formatNumber } from "@/lib/format";

import type { ProductKind } from "./engine/template/schema";
import type { PrintOption } from "./print-option-schema";

// Words of the print choice (FE-02 §A1, §2): what the customer reads of a print method and its layout.

/**
 * Beside a RECT_MEDIAN wall (screen / dry offset on the formed cup): its sizes read along the wall's middle, and the
 * producer bends the flat art round the cone - larger near the rim, smaller near the base (`medianStretch`).
 */
export const STUDIO_RECT_NOTE = (topPct: number, bottomPct: number) =>
  `Kích thước tính theo đường giữa thân ly. In lên ly, phần gần miệng to hơn khoảng ${topPct}%, gần đáy nhỏ hơn khoảng ${bottomPct}% — xem 3D để kiểm tra.`;

/** "In lụa · Một mặt"; `kind`: what is printed on (`printLayoutName`). */
export const printChoiceText = (methodName: string, layout: string, kind?: string | null) =>
  `${methodName} · ${printLayoutName(layout, kind)}`;

/** "In lụa · Một mặt · 2 màu (2 bản)": what the Production Coordinator confirmed at approval (FE-02 §A9). */
export const confirmedPrintText = (
  confirmed: { methodName: string; layout: string; colourCount: number; plateCount: number },
  kind?: string | null,
) =>
  `${printChoiceText(confirmed.methodName, confirmed.layout, kind)} · ${confirmed.colourCount} màu (${confirmed.plateCount} bản)`;

/** "Từ 1.000 cái · khoảng 5 ngày" - a part not declared is left out; null when neither is. */
export function orderTermsText(
  option: Pick<PrintOption, "minOrderQuantity" | "leadTimeDays">,
): string | null {
  const parts = [
    option.minOrderQuantity != null ? `Từ ${formatNumber(option.minOrderQuantity)} cái` : null,
    option.leadTimeDays != null ? `khoảng ${option.leadTimeDays} ngày` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

const BAG_COVERAGE: Readonly<Record<string, string>> = {
  ONE_SIDE: "Mặt trước",
  TWO_SIDES: "Mặt trước và mặt sau",
  FULL_WRAP: "Mọi mặt",
};
const BOX_COVERAGE: Readonly<Record<string, string>> = {
  ONE_SIDE: "In ở nắp, các mặt khác để trống",
  TWO_SIDES: "In ở nắp và mặt trước, các mặt khác để trống",
  FULL_WRAP: "In nắp, đáy và bốn mặt quanh hộp",
};

/**
 * Where the choice prints, in words beside the coverage figure: "Một ô rộng 60 mm ở mặt trước", "Quanh thân, chừa
 * 13 mm ở mối dán", "Quanh thân, chừa hở 5 mm ở mặt sau". A bag and a box print whole faces. The gap round the cup is
 * the glue seam of a sheet formed into the cup (`seamMode` GLUE), or an unprinted gap where the art meets itself on a
 * formed cup (GAP: a plastic cup has no glue).
 */
export function coverageText(
  option: Pick<PrintOption, "printLayout" | "frameWidthMm" | "seamGapMm" | "seamMode">,
  kind: ProductKind,
): string {
  if (kind !== "parametric-cup") {
    const faces = kind === "parametric-box" ? BOX_COVERAGE : BAG_COVERAGE;
    return faces[option.printLayout] ?? printLayoutName(option.printLayout, kind);
  }
  const width = option.frameWidthMm != null ? formatNumber(option.frameWidthMm) : null;
  switch (option.printLayout) {
    case "ONE_SIDE":
      return width ? `Một ô rộng ${width} mm ở mặt trước` : "Mặt trước";
    case "TWO_SIDES":
      // The two frames sit at ¼ and ¾ round the body (`printFrames`): on the sides, facing each other, not front and
      // back (the back is the seam). Owner decision 2026-12-21.
      return width
        ? `Hai ô rộng ${width} mm, đối diện nhau trên thân ly`
        : "Hai ô đối diện nhau trên thân ly";
    case "FULL_WRAP":
      return option.seamGapMm
        ? option.seamMode === "GAP"
          ? `Quanh thân, chừa hở ${formatNumber(option.seamGapMm)} mm ở mặt sau`
          : `Quanh thân, chừa ${formatNumber(option.seamGapMm)} mm ở mối dán`
        : "Quanh thân";
    default:
      return printLayoutName(option.printLayout);
  }
}

/** The key of an option inside a radio group. */
export const optionKey = (option: Pick<PrintOption, "methodCode" | "printLayout">) =>
  `${option.methodCode}/${option.printLayout}`;

export const PRINT_CHOICE_LABELS = {
  pickTitle: "Chọn cách in",
  pickDescription:
    "Cách in quyết định số màu được dùng và cách vẽ. Bạn vẫn đổi được trong trình thiết kế.",
  start: "Bắt đầu thiết kế",
  launcherTitle: "Chọn cách in cho thiết kế mới",
  launcherDescription:
    "Mỗi cách in cho in một vùng khác nhau trên sản phẩm. Phần tô màu là chỗ bạn được đặt hình. Bạn vẫn đổi được cách in trong trình thiết kế.",
  backToProduct: "Về trang sản phẩm",
  picked: (choice: string) => `Đã chọn ${choice}`,
  pickPrompt: "Chọn một cách in để tiếp tục",
  figureLabel: (choice: string, where: string) => `${choice}: ${where}`,
  factColours: "Tối đa",
  factColoursValue: (n: number) => `${n} màu`,
  factMinimum: "Đặt từ",
  factMinimumValue: (n: number) => `${formatNumber(n)} cái`,
  factLead: "Làm khoảng",
  factLeadValue: (n: number) => `${n} ngày`,
  factUnknown: "Hỏi Sale",
  noneTitle: "Chưa có cách in",
  noneDescription:
    "Quy cách này chưa có cách in nào nên chưa gửi duyệt được. Nhắn Sale để được tư vấn.",
  change: "Đổi cách in",
  current: "Cách in",
  notChosen: "Chưa chọn cách in",
  chooseFirst: "Chọn cách in trước khi gửi duyệt.",
  noLongerOffered: "Cách in này không còn dùng cho quy cách. Hãy chọn cách in khác.",
  changed: "Đã đổi cách in. File cũ không dùng được nữa, cần xuất lại.",
  confirm: "Đổi",
  cancel: "Hủy",
} as const;
