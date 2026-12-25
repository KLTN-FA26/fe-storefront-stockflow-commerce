import { GoodsTable } from "@/components/storefront/desk/goods-table";
import { PaperHead } from "@/components/storefront/desk/paper";
import { PlateKeepLine } from "@/lib/customer-skus";
import { goodsSummary } from "@/lib/domain/goods-count";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { orderLineName } from "../selectors";
import type { Order } from "../types";
import { LinePrintText } from "./line-print";
import { OrderFeeList } from "./order-fee-list";

/**
 * The order's lines: the design's picture and name when the BE sends them (R5-3), the SKU, cartons and pieces as the
 * quote and the contract say them (SF-UX-31), the price per piece; then its fee lines, as the quote page lists them under
 * its lines.
 */
export function OrderLinesCard({ order }: { order: Order }) {
  const money = (amount: number) => formatMoney(amount, order.currency);
  return (
    <section className="space-y-7" aria-labelledby="order-lines-heading">
      <PaperHead
        id="order-lines-heading"
        title="Báo giá"
        number={goodsSummary(
          order.lines.map(({ cartons, quantity }) => ({ cartons, pieces: quantity })),
        )}
      />
      <GoodsTable
        label="Các mặt hàng"
        rows={order.lines.map((line) => {
          const name = orderLineName(line);
          const pieces = `${formatNumber(line.quantity)} cái`;
          return {
            key: line.lineId,
            said: [line.designName, line.productName, line.variantName, line.sku],
            src: line.previewUrl,
            name: name ?? line.sku,
            about: (
              <>
                {name ? (
                  <p className="text-ink-secondary break-words tabular-nums">
                    {line.sku}
                    {line.unitsPerCarton
                      ? ` · ${formatNumber(line.unitsPerCarton)} cái/thùng`
                      : null}
                  </p>
                ) : null}
                <LinePrintText print={line.print} />
                {line.designSnapshotId && !line.designName ? <p>Có thiết kế riêng</p> : null}
                <PlateKeepLine sku={line.sku} />
              </>
            ),
            quantity:
              line.cartons == null
                ? { value: pieces }
                : { value: `${formatNumber(line.cartons)} thùng`, note: pieces },
            price: { value: `${money(line.unitPrice)}/cái` },
            total: { value: money(line.lineTotal) },
          };
        })}
      />
      <OrderFeeList fees={order.fees} currency={order.currency} />
    </section>
  );
}
