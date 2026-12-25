import { QUOTE_BATCH_AMOUNTS_TEXT as T } from "@/constants/quote-batch-amounts";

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

const CELL = "py-3 pr-6 last:pr-0";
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
    <section aria-label={T.heading} className={className}>
      <h3 className="text-support flex items-baseline gap-2 font-semibold">
        {T.heading}
        <span className="text-note text-ink-secondary font-normal">{T.hint}</span>
      </h3>
      <div className="mt-3 overflow-x-auto">
        <table className="text-note w-full text-left">
          <caption className="sr-only">{`${T.heading} (${T.hint})`}</caption>
          <thead className="text-ink-secondary">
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
          <tbody className="border-border-default divide-border-default divide-y border-y">
            {rows.map((row) => (
              <tr key={row.batchNo}>
                <th scope="row" className={`${CELL} font-medium`}>
                  {T.batch(row.batchNo)}
                  {row.deliveryDate ? (
                    <span className="text-ink-secondary block font-normal tabular-nums">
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
