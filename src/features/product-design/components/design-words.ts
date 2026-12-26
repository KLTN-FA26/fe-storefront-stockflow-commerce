import { formatDateTime, formatNumber } from "@/lib/format";
import { variantLabel } from "@/lib/catalog/variant-label";
import { printLayoutName } from "@/lib/domain/print-layout";

import { isReturned } from "../lifecycle";

import type { Design, DesignStatus } from "../types";

/** Where a design stands, as the customer's own pages say it (the design tool keeps the longer hints of the lifecycle). */
const STATE: Record<DesignStatus, string> = {
  DRAFT: "Bản nháp",
  SALES_REVIEW: "Nhân viên kinh doanh đang xem",
  PENDING_REVIEW: "Đang duyệt kỹ thuật",
  APPROVED: "Đã duyệt",
  ARCHIVED: "Đã xóa",
};

export const stateName = (status: DesignStatus, returned: boolean) =>
  returned ? "Cần sửa" : STATE[status];

export const designStateName = (design: Pick<Design, "status" | "lastReturn">) =>
  stateName(design.status, isReturned(design));

/** A product and its variant in one line; a variant known only by its code (which `code` begins with) is left out. */
function goodsName(title: string, variant: string | null | undefined, code: string): string {
  if (!variant || code.startsWith(variant)) return title;
  return title.toLowerCase().includes(variant.toLowerCase()) ? title : `${title} ${variant}`;
}

/** What the design is printed on. */
export const productLine = ({ product, variant }: Pick<Design, "product" | "variant">): string =>
  goodsName(
    product.title,
    variantLabel({ sku: variant.sku, name: variant.label }, product.title),
    variant.sku,
  );

/** "In lụa một mặt, 2 màu": as confirmed when it was approved, else as chosen; null before a method is chosen. */
export function printLine({ print }: Pick<Design, "print">): string | null {
  if (!print) return null;
  const { methodName, layout } = print.confirmed ?? print;
  const colours = print.confirmed?.colourCount ?? print.countedColours;
  const how = `${methodName} ${printLayoutName(layout, print.modelKind).toLowerCase()}`;
  return colours ? `${how}, ${formatNumber(colours)} màu` : how;
}

const at = (iso: string | null) =>
  iso && !Number.isNaN(Date.parse(iso)) ? formatDateTime(iso) : null;

/** The small print of a design: when what it waits for began, and its own code once it has one. */
export function designSmallPrint(design: Design): string | null {
  if (design.status === "APPROVED")
    return design.customerSku ? `Mã hàng ${design.customerSku}` : null;
  if (design.status === "DRAFT") {
    const saved = at(design.updatedAt);
    return saved ? `Lưu ${saved}` : null;
  }
  const sent = at(design.submittedAt);
  return sent ? `Gửi ${sent}` : null;
}
