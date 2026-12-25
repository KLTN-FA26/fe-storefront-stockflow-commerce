import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { Order } from "../types";

/** The slip of the order it all starts from, standing on the cover: when it was, how much, what it came to. */
export function ReorderDocket({ order }: { order: Order }) {
  const inCartons = order.lines.every(({ cartons }) => cartons != null);
  const amount = order.lines.reduce(
    (sum, line) => sum + (inCartons ? (line.cartons ?? 0) : line.quantity),
    0,
  );
  return (
    <div className="absolute top-9 right-[var(--page-x)] hidden h-full w-96 lg:block">
      {/* Its copy, a little askew under it. */}
      <span
        aria-hidden="true"
        className="bg-stock-paper absolute inset-0 origin-bottom-right -rotate-3 shadow-[var(--sh-leaf)]"
      />
      <dl
        data-sheet=""
        className="bg-bg-surface text-ink-primary text-note relative grid h-full grid-cols-[1fr_auto] content-start gap-y-1 px-6 pt-5 tabular-nums shadow-[var(--sh-leaf)]"
      >
        <dt className="text-sub font-semibold">Đơn cũ</dt>
        <dd className="self-center text-right">{formatDate(order.placedAt)}</dd>
        <div className="border-border-default col-span-2 my-2 border-t" />
        <dt className="text-ink-secondary">{formatNumber(order.lines.length)} mặt hàng</dt>
        <dd className="text-right">
          {formatNumber(amount)} {inCartons ? "thùng" : "cái"}
        </dd>
        <dt className="text-support self-end font-semibold">Tổng có thuế GTGT</dt>
        <dd className="text-sub text-right font-semibold">
          {formatMoney(order.total, order.currency)}
        </dd>
      </dl>
    </div>
  );
}
