import { CopyFieldButton } from "@/components/storefront/copy-field-button";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { formatMoney } from "@/lib/format/money";
import { discrepancyKindText, refundOutcome, type CustomerReturn } from "@/lib/returns";

import { amountText, type ReturnedGoods } from "../goods";

/** What became of a line after it was asked for, where that differs: nothing is said twice. */
function laterCounts({ line, unitsPerCarton }: ReturnedGoods, someRefunded: boolean): string[] {
  const { requestedQuantity: asked, approvedQuantity: approved, receivedQuantity: received } = line;
  const { refundQuantity: refunded } = line;
  const count = (pieces: number) => amountText(pieces, unitsPerCarton);
  const expected = approved ?? asked;
  return [
    approved != null && approved !== asked ? `Được duyệt ${count(approved)}` : null,
    received != null && received !== expected ? `Kho nhận ${count(received)}` : null,
    refunded > 0 && refunded !== (received ?? expected) ? `Hoàn tiền ${count(refunded)}` : null,
    // Cartons are settled per SKU: beside goods that were refunded, those that were not say so.
    someRefunded && refunded === 0 ? "Không được hoàn tiền" : null,
  ].filter((text): text is string => text !== null);
}

function hasRefund(request: CustomerReturn): boolean {
  if (request.refundedAmount == null && request.offsetAmount == null) return false;
  const outcome = refundOutcome(request);
  return outcome === null || outcome === "REFUNDED";
}

/** Whether the slip says anything the cover does not: one kind of goods going back as asked is told there in full. */
const tellsMore = (request: CustomerReturn, goods: readonly ReturnedGoods[]) =>
  goods.length > 1 ||
  hasRefund(request) ||
  (request.discrepancies ?? []).length > 0 ||
  goods.some((one) => laterCounts(one, false).length > 0);

/**
 * The refund: what was set off against installments still owed, and what is paid back (15 §4.5). Not shown for a return
 * closed without one (SF-01): a sum of "0 ₫" would read as a refund.
 */
function Refund({ request }: { request: CustomerReturn }) {
  if (!hasRefund(request)) return null;
  const money = (amount: number) => formatMoney(amount, request.currency ?? "VND");
  const offset = request.offsetAmount ?? 0;
  const paid = request.refundedAmount ?? 0;
  const parts = [
    ["Trừ vào đợt thanh toán còn nợ", offset],
    ["Chuyển khoản", paid],
  ] as const;
  return (
    <section
      aria-labelledby="return-refund-heading"
      className="border-border-default border-t pt-3 pb-3"
    >
      <h3 id="return-refund-heading" className="sr-only">
        Hoàn tiền
      </h3>
      <dl className="text-note grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 tabular-nums">
        {offset > 0
          ? parts.map(([name, amount]) => (
              <div key={name} className="contents">
                <dt className="text-ink-secondary">{name}</dt>
                <dd className="text-right">{money(amount)}</dd>
              </div>
            ))
          : null}
        <dt className="pt-1">
          <span className="text-support block font-semibold">Tiền hoàn</span>
          <span className="text-ink-secondary">có thuế GTGT</span>
        </dt>
        <dd className="text-sub border-ink-primary self-start border-b-[3px] border-double pt-1 text-right font-semibold">
          {money(offset + paid)}
        </dd>
      </dl>
    </section>
  );
}

/** The slip of a return: what goes back, how much of it, and what is refunded for it; none where the cover has said it all. */
export function ReturnSlip({
  request,
  goods,
}: {
  request: CustomerReturn;
  goods: readonly ReturnedGoods[];
}) {
  if (!tellsMore(request, goods)) return null;
  const someRefunded = goods.some(({ line }) => line.refundQuantity > 0);
  const discrepancies = (request.discrepancies ?? []).map(({ kind, sku, quantity }) => {
    const known = goods.find(({ line }) => line.sku === sku);
    return `${known?.name ?? sku} ${discrepancyKindText(kind)} ${amountText(quantity, known?.unitsPerCarton ?? null)}`;
  });
  return (
    <section
      aria-labelledby="return-slip-heading"
      data-sheet=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-3 shadow-[var(--sh-leaf)]"
    >
      <h2 id="return-slip-heading" className="text-sub font-semibold">
        Phiếu trả hàng
      </h2>
      {/* While the goods have to come back, the number stands on the carton's label. */}
      {request.status === "AWAITING_RETURN" ? null : (
        <p className="text-note text-ink-secondary -mt-2.5 -mb-3 flex items-center tabular-nums">
          {request.rmaNumber}
          <CopyFieldButton value={request.rmaNumber} fieldName="số yêu cầu" />
        </p>
      )}
      <ul className="divide-border-default border-border-default mt-3 divide-y border-t">
        {goods.map((one) => (
          <li key={one.line.id} className="text-note flex items-center gap-4 py-3">
            <GoodsPicture
              said={one.said}
              src={one.src}
              sizes="64px"
              className="size-16 shrink-0 rounded-[var(--r-sm)]"
            />
            <div className="min-w-0 flex-1 tabular-nums">
              <p className="line-clamp-2 font-semibold">{one.name}</p>
              <p className="text-ink-secondary">
                {amountText(one.line.requestedQuantity, one.unitsPerCarton)}
              </p>
              {laterCounts(one, someRefunded).map((text) => (
                <p key={text}>{text}</p>
              ))}
              {goods.length > 1 && one.line.refundAmount ? (
                <p className="text-right">
                  {formatMoney(one.line.refundAmount, request.currency ?? "VND")}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {discrepancies.length > 0 ? (
        <p className="text-note border-border-default border-t py-3 text-pretty tabular-nums">
          Kho ghi nhận: {discrepancies.join("; ")}.
        </p>
      ) : null}
      <Refund request={request} />
    </section>
  );
}
