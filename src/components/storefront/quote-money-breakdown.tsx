import { cn } from "@/lib/cn";

/** One fee line of a quote as the BE answered it: its customer label and amount before VAT. */
export interface BreakdownFee {
  id: string;
  label: string;
  amount: number | null | undefined;
  /** How the fee was made, under its name: a carton surcharge's "đơn giá/thùng × số thùng · lý do". */
  detail?: string | null | undefined;
}

interface QuoteMoneyBreakdownProps {
  subtotal: number | null | undefined;
  fees: readonly BreakdownFee[];
  tax: number | null | undefined;
  total: number | null | undefined;
  /** Formats an amount in the quote's currency. */
  money: (amount: number) => string;
  className?: string | undefined;
}

/**
 * What the customer pays, transparently (14 BR-09, VC-1; Module 14 "totals must be transparent"): goods,
 * each fee line by name, VAT, and the total with it — the BE's figures, not
 * a preview. A figure the BE has not given yet shows "—". The double line under a sum is a clerk's.
 */
export function QuoteMoneyBreakdown({
  subtotal,
  fees,
  tax,
  total,
  money,
  className,
}: QuoteMoneyBreakdownProps) {
  const shown = (amount: number | null | undefined) => (amount == null ? "—" : money(amount));
  const row = "flex items-baseline justify-between gap-4";
  return (
    <dl className={cn("text-note space-y-1 tabular-nums", className)}>
      <div className={row}>
        <dt className="text-ink-secondary">Tiền hàng</dt>
        <dd>{shown(subtotal)}</dd>
      </div>
      {fees.map((fee) => (
        <div key={fee.id} className={row}>
          <dt className="text-ink-secondary min-w-0">
            {fee.label}
            {fee.detail ? <span className="block">{fee.detail}</span> : null}
          </dt>
          <dd className="shrink-0">{shown(fee.amount)}</dd>
        </div>
      ))}
      <div className={row}>
        <dt className="text-ink-secondary">Thuế GTGT</dt>
        <dd>{shown(tax)}</dd>
      </div>
      <div className={cn(row, "pt-1")}>
        <dt className="text-support font-semibold">Tổng có thuế GTGT</dt>
        <dd className="text-sub border-ink-primary shrink-0 border-b-[3px] border-double font-semibold">
          {shown(total)}
        </dd>
      </div>
    </dl>
  );
}
