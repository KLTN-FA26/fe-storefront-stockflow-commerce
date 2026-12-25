import { TONE_INK } from "@/components/storefront/tone-badge";
import { cn } from "@/lib/cn";
import { daysUntil } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { installmentStatusMeta, isPayable, type Installment } from "@/lib/installments";

import { dayText } from "../milestone-text";

/** The state in words (`TONE_INK`: no chip), how late it is, and the day that goes with it. */
export function Standing({ installment }: { installment: Installment }) {
  const { label, tone } = installmentStatusMeta(installment);
  const late = installment.overdue && installment.dueDate ? -daysUntil(installment.dueDate) : 0;
  const day = dayText(installment);
  return (
    <div className="order-1 min-w-0 tabular-nums @[46rem]:order-none">
      <p data-tone={tone} className={cn("font-semibold", TONE_INK[tone])}>
        <span>{label}</span>
        {late > 0 ? <span> {formatNumber(late)} ngày</span> : null}
      </p>
      {day ? <p className="text-ink-secondary">{day}</p> : null}
    </div>
  );
}

/**
 * How the amount came to what is left of it, only where that is not the whole. Audit r2 money L-5: an installment may
 * have been reduced (the rest of the order closed, goods returned), so what was paid alone does not explain it.
 */
export function Reckoning({
  installment,
  className,
}: {
  installment: Installment;
  className?: string;
}) {
  const { amount, paidAmount, currency } = installment;
  const reduced = installment.reducedAmount ?? 0;
  if (reduced <= 0 && (paidAmount <= 0 || !isPayable(installment))) return null;
  const parts = [
    ["Cả đợt", amount],
    ["Đã trả", paidAmount],
    ["Đã giảm", reduced],
  ] as const;
  return (
    <dl
      className={cn(
        "text-ink-secondary order-3 col-span-full flex flex-wrap gap-x-5 tabular-nums",
        className,
      )}
    >
      {parts.map(([label, value]) =>
        value > 0 ? (
          <div key={label} className="flex gap-1.5">
            <dt>{label}</dt>
            <dd className="text-ink-primary font-medium">{formatMoney(value, currency)}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}

/** Money that came for it and is still looked into: not yet taken off what is asked for. */
export function UnderReview({
  installment,
  className,
}: {
  installment: Installment;
  className?: string;
}) {
  const received = isPayable(installment) ? (installment.receivedUnderReview ?? 0) : 0;
  if (received <= 0) return null;
  return (
    <p className={cn("text-info-ink order-3 col-span-full font-medium", className)}>
      Đã nhận {formatMoney(received, installment.currency)}, đang kiểm
    </p>
  );
}
