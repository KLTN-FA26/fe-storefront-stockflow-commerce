import { cn } from "@/lib/cn";

/** One fee line of a quote as the BE answered it: its customer label and amount before VAT. */
export interface BreakdownFee {
  id: string;
  label: string;
  amount: number | null | undefined;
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
 * each fee line by name (the shipping fee among them), VAT, and the total with it — the BE's figures, not
 * a preview. A figure the BE has not given yet shows "—".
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
  return (
    <dl className={cn("space-y-1.5 text-sm", className)}>
      <div className="flex justify-between gap-4">
        <dt className="text-ink-secondary">Tiền hàng</dt>
        <dd className="text-ink-primary tabular-nums">{shown(subtotal)}</dd>
      </div>
      {fees.map((fee) => (
        <div key={fee.id} className="flex justify-between gap-4">
          <dt className="text-ink-secondary">{fee.label}</dt>
          <dd className="text-ink-primary tabular-nums">{shown(fee.amount)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4">
        <dt className="text-ink-secondary">Thuế VAT</dt>
        <dd className="text-ink-primary tabular-nums">{shown(tax)}</dd>
      </div>
      <div className="border-border-default flex items-baseline justify-between gap-4 border-t pt-2">
        <dt className="text-ink-primary font-semibold">Tổng có VAT</dt>
        <dd className="font-display text-ink-primary text-lg font-bold tabular-nums">
          {shown(total)}
        </dd>
      </div>
    </dl>
  );
}
