import { SHIPPING_FEE_DETAIL_TEXT as T } from "@/constants/quote-fees";

import type { QuoteShippingFeeBatch } from "@/lib/domain/quote-shipping-fee";
import { formatNumber } from "@/lib/format/number";

interface ShippingFeeBatchesProps {
  batches: readonly QuoteShippingFeeBatch[];
  money: (amount: number) => string;
}

function Part({
  label,
  amount,
  money,
}: {
  label: string;
  amount: number | null | undefined;
  money: (amount: number) => string;
}) {
  if (amount == null) return null;
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-tertiary">{label}</dt>
      <dd className="text-ink-secondary tabular-nums">{money(amount)}</dd>
    </div>
  );
}

/**
 * How each delivery batch was priced (pricing plan 2026-12-03 §2): drop fee + volume fee + extra km fee,
 * then the minimum; then what the offer charges for it (`chargedFee`, item 11) when the fee is the
 * lines' surcharges. Explanation only: the binding figure is the total above it.
 */
export function ShippingFeeBatches({ batches, money }: ShippingFeeBatchesProps) {
  if (batches.length === 0) return null;
  return (
    <div className="space-y-2">
      <h4 className="text-ink-secondary text-xs font-medium">{T.howComputed}</h4>
      <ol className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
        {batches.map((batch) => (
          <li key={batch.batchNo} className="space-y-1 p-3 text-xs">
            <p className="text-ink-primary font-medium tabular-nums">
              {T.batch(batch.batchNo, batch.volumeM3 == null ? "—" : formatNumber(batch.volumeM3))}
            </p>
            <dl className="space-y-0.5">
              <Part label={T.dropFee} amount={batch.dropFee} money={money} />
              <Part label={T.volumeFee} amount={batch.volumeFee} money={money} />
              <Part label={T.extraKmFee} amount={batch.extraKmFee} money={money} />
              <Part label={T.subtotal} amount={batch.subtotal} money={money} />
              <div className="flex justify-between gap-3">
                <dt className="text-ink-secondary font-medium">{T.batchFee}</dt>
                <dd className="text-ink-primary font-medium tabular-nums">
                  {batch.fee == null ? "—" : money(batch.fee)}
                </dd>
              </div>
              {batch.chargedFee != null ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-primary font-semibold">{T.batchCharged}</dt>
                  <dd className="text-ink-primary font-semibold tabular-nums">
                    {money(batch.chargedFee)}
                  </dd>
                </div>
              ) : null}
            </dl>
            {batch.minimumApplied ? <p className="text-warning-ink">{T.minimumApplied}</p> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
