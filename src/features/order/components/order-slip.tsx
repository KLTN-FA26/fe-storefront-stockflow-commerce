import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { cartonsText } from "@/lib/domain/goods-count";
import { quoteFeeLabel } from "@/lib/domain/quote-fees";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { orderLineName } from "../selectors";

import type { Order } from "../types";

/**
 * The slip that stays beside every paper of an order: what was ordered, how much of it, what it comes to. One name for the
 * total, the contract's own, with its tax shown here once (SF-UX-32); the double line under a sum is a clerk's.
 */
export function OrderSlip({ order, withGoods }: { order: Order; withGoods: boolean }) {
  const money = (amount: number) => formatMoney(amount, order.currency);
  const fees = (order.fees ?? []).filter(({ amount }) => (amount ?? 0) > 0);
  return (
    <section
      aria-labelledby="order-slip-heading"
      data-sheet=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2 id="order-slip-heading" className="text-sub font-semibold">
        Phiếu đặt in
      </h2>
      {withGoods ? (
        <ul className="divide-border-default border-border-default mt-3 divide-y border-t">
          {order.lines.map((line) => (
            <li key={line.lineId} className="text-note flex items-center gap-4 py-3">
              <GoodsPicture
                said={[line.designName, line.productName, line.variantName, line.sku]}
                src={line.previewUrl}
                sizes="64px"
                className="size-16 shrink-0 rounded-[var(--r-sm)]"
              />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-semibold">{orderLineName(line) ?? line.sku}</p>
                {/* The pieces are on the papers beside it; here they would push the price to a line of its own. */}
                <p className="flex items-baseline justify-between gap-3 tabular-nums">
                  <span className="text-ink-secondary">
                    {line.cartons
                      ? `${formatNumber(line.cartons)} thùng`
                      : cartonsText(line.cartons, line.quantity)}
                  </span>
                  <span>{money(line.lineTotal)}</span>
                </p>
              </div>
            </li>
          ))}
          {fees.map(({ kind, sku, amount }, index) => (
            <li
              key={`${kind}-${sku}-${index}`}
              className="text-note flex items-baseline justify-between gap-3 py-3 tabular-nums"
            >
              <span>{quoteFeeLabel(kind)}</span>
              <span>{money(amount ?? 0)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <dl className="text-note border-border-default mt-3 grid grid-cols-[1fr_auto] gap-y-1 border-t pt-3 tabular-nums">
        {order.netAmount != null && order.taxAmount != null ? (
          <>
            <dt className="text-ink-secondary">
              {fees.length > 0 ? "Tiền hàng và phí" : "Tiền hàng"}
            </dt>
            <dd className="text-right">{money(order.netAmount)}</dd>
            <dt className="text-ink-secondary">Thuế GTGT</dt>
            <dd className="text-right">{money(order.taxAmount)}</dd>
          </>
        ) : null}
        <dt className="text-support self-end pt-1 font-semibold">Tổng có thuế GTGT</dt>
        <dd className="text-sub border-ink-primary border-b-[3px] border-double pt-1 text-right font-semibold">
          {money(order.total)}
        </dd>
      </dl>
    </section>
  );
}
