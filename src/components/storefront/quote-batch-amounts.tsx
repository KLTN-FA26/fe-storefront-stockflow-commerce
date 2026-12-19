import { QUOTE_BATCH_AMOUNTS_TEXT as T } from "@/constants/quote-batch-amounts";

import { cn } from "@/lib/cn";
import type { QuoteBatchAmount } from "@/lib/domain/quote-batch-amounts";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

interface QuoteBatchAmountsProps {
  rows: readonly QuoteBatchAmount[];
  /** Formats an amount in the quote's currency. */
  money: (amount: number) => string;
  /** The chat's acceptance dialog is narrow: batch, cartons and total only. */
  compact?: boolean;
  className?: string | undefined;
}

const CELL = "px-3 py-2";
const NUM = `${CELL} text-right whitespace-nowrap tabular-nums`;

/**
 * What each delivery batch of the quote comes to (HOP-DONG-API 18/12 §6.7): indicative, since the payment plan
 * is the contract's. The surcharge and plate fee columns show only when some batch has one. Nothing while the
 * BE sends no row (a line unpriced, an older quote).
 */
export function QuoteBatchAmounts({
  rows,
  money,
  compact = false,
  className,
}: QuoteBatchAmountsProps) {
  if (rows.length === 0) return null;
  const surcharge = !compact && rows.some((row) => row.surcharge > 0);
  const plateFees = !compact && rows.some((row) => row.plateFees > 0);
  return (
    <section aria-label={T.heading} className={cn("space-y-2", className)}>
      <h3 className="text-ink-primary flex items-baseline gap-2 text-sm font-semibold">
        {T.heading}
        <span className="text-ink-tertiary text-xs font-normal">{T.hint}</span>
      </h3>
      <div className="border-border-default overflow-x-auto rounded-[var(--r-md)] border">
        <table className="text-ink-primary w-full text-left text-sm">
          <caption className="sr-only">{`${T.heading} (${T.hint})`}</caption>
          <thead className="text-ink-secondary bg-bg-subtle border-border-default border-b text-xs">
            <tr>
              <th scope="col" className={`${CELL} font-medium`}>
                {T.batchColumn}
              </th>
              <th scope="col" className={`${NUM} font-medium`}>
                {T.cartons}
              </th>
              {compact ? null : (
                <th scope="col" className={`${NUM} font-medium`}>
                  {T.goods}
                </th>
              )}
              {surcharge ? (
                <th scope="col" className={`${NUM} font-medium`}>
                  {T.surcharge}
                </th>
              ) : null}
              {plateFees ? (
                <th scope="col" className={`${NUM} font-medium`}>
                  {T.plateFees}
                </th>
              ) : null}
              {compact ? null : (
                <th scope="col" className={`${NUM} font-medium`}>
                  {T.tax}
                </th>
              )}
              <th scope="col" className={`${NUM} font-medium`}>
                {T.total}
              </th>
            </tr>
          </thead>
          <tbody className="divide-border-default divide-y">
            {rows.map((row) => (
              <tr key={row.batchNo}>
                <th scope="row" className={`${CELL} font-medium`}>
                  {T.batch(row.batchNo)}
                  {row.deliveryDate ? (
                    <span className="text-ink-tertiary block text-xs font-normal tabular-nums">
                      {formatDate(row.deliveryDate)}
                    </span>
                  ) : null}
                </th>
                <td className={NUM}>{formatNumber(row.cartons)}</td>
                {compact ? null : <td className={NUM}>{money(row.goods)}</td>}
                {surcharge ? <td className={NUM}>{money(row.surcharge)}</td> : null}
                {plateFees ? <td className={NUM}>{money(row.plateFees)}</td> : null}
                {compact ? null : <td className={NUM}>{money(row.tax)}</td>}
                <td className={`${NUM} font-semibold`}>{money(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
