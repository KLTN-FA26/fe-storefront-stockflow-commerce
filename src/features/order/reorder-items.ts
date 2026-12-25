import { goodsName } from "@/lib/domain/goods-name";

import { blockedReasonText, type ReorderLine } from "./reorder-draft";

import type { Order, OrderLine } from "./types";

/** A line of the old order as "Đặt lại" shows it: named and pictured as on the order itself. */
export interface ReorderItem {
  key: string;
  line: ReorderLine;
  name: string;
  /** What it is printed on, where the name does not say so; the SKU code when nothing else is known. */
  kind: string | null;
  /** Everything that tells what kind of goods it is (`GoodsPicture`). */
  said: readonly (string | null | undefined)[];
  src: string | null;
  /** Why it cannot be asked for again; null: it can. */
  blocked: string | null;
}

/** The request names designs: a line without one cannot be on it, whatever else is said of it. */
export const canAskAgain = ({ requestable, designId }: ReorderLine): boolean =>
  requestable && !!designId;

/** The draft names a line by its design and its SKU; the order knows the rest of it: the product, the picture. */
const onOrder = (line: ReorderLine, lines: readonly OrderLine[]) =>
  lines.find((one) => !!line.designSnapshotId && one.designSnapshotId === line.designSnapshotId) ??
  lines.find((one) => one.sku === line.sku);

export function reorderItems(
  lines: readonly ReorderLine[],
  order: Pick<Order, "lines"> | undefined,
): ReorderItem[] {
  return lines.map((line, index) => {
    const known = onOrder(line, order?.lines ?? []);
    const product = goodsName({ ...known, designName: null });
    const name = goodsName({ ...known, designName: line.designName ?? known?.designName });
    const kind = product ?? line.sku;
    return {
      // A SKU can stand there twice, once for each design on it.
      key: `${line.sku}-${line.designId ?? ""}-${index}`,
      line,
      name: name ?? line.sku,
      kind: kind === (name ?? line.sku) ? null : kind,
      said: [line.designName, known?.productName, known?.variantName, line.sku],
      src: known?.previewUrl ?? null,
      blocked: canAskAgain(line) ? null : blockedReasonText(line.blockedReason),
    };
  });
}
