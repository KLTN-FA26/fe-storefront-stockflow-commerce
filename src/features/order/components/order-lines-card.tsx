import { LineGoods } from "@/components/storefront/line-goods";
import { PlateKeepLine } from "@/lib/customer-skus";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { orderLineName } from "../selectors";
import type { Order, OrderLine } from "../types";
import { LinePrintText } from "./line-print";
import { LineProduction } from "./line-production";
import { OrderFeeList } from "./order-fee-list";

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";

/** "40 thùng (20.000 cái)", the contract's wording; a line without cartons counts pieces. */
export function lineQuantityText(line: Pick<OrderLine, "cartons" | "quantity">): string {
  if (line.cartons == null) return `${formatNumber(line.quantity)} cái`;
  return `${formatNumber(line.cartons)} thùng (${formatNumber(line.quantity)} cái)`;
}

/** "1 mặt hàng · 40 thùng", or pieces when a line has no cartons (an order before 4B-2). */
function linesSummary(lines: readonly OrderLine[]): string {
  const cartons = lines.every((line) => line.cartons != null)
    ? `${formatNumber(lines.reduce((sum, line) => sum + (line.cartons ?? 0), 0))} thùng`
    : `${formatNumber(lines.reduce((sum, line) => sum + line.quantity, 0))} cái`;
  return `${formatNumber(lines.length)} mặt hàng · ${cartons}`;
}

/**
 * The order's lines: the design's thumbnail and name when the BE sends them (R5-3), the SKU, cartons
 * and pieces formatted as the quote and contract say them (SF-UX-31), the price per piece; then its fee
 * lines, as the quote page lists them under its lines.
 */
export function OrderLinesCard({ order }: { order: Order }) {
  const money = (amount: number) => formatMoney(amount, order.currency);
  return (
    <section className={CARD} aria-labelledby="order-lines-heading">
      <h2
        id="order-lines-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        Sản phẩm{" "}
        <span className="text-ink-secondary text-sm font-normal tabular-nums">
          ({linesSummary(order.lines)})
        </span>
      </h2>
      <ul className="divide-border-default mt-1 divide-y">
        {order.lines.map((line) => (
          <li key={line.lineId} className="flex items-start justify-between gap-4 py-3">
            <div className="min-w-0 space-y-1">
              <LineGoods
                sku={line.sku}
                designName={orderLineName(line)}
                previewUrl={line.previewUrl}
                unitsPerCarton={line.unitsPerCarton}
              />
              <p className="text-ink-secondary text-sm tabular-nums">
                {lineQuantityText(line)} × {money(line.unitPrice)}/cái
              </p>
              <LinePrintText print={line.print} />
              {line.designSnapshotId && !line.designName ? (
                <p className="text-ink-secondary text-xs font-medium">Có thiết kế riêng</p>
              ) : null}
              <LineProduction line={line} />
              <PlateKeepLine sku={line.sku} />
            </div>
            <p className="text-ink-primary shrink-0 font-semibold tabular-nums">
              {money(line.lineTotal)}
            </p>
          </li>
        ))}
      </ul>
      <OrderFeeList fees={order.fees} currency={order.currency} />
    </section>
  );
}
