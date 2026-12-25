import { QUOTE_ACTION_BAR as L } from "@/constants/quote-action-bar";

import { formatMoney } from "@/lib/format/money";

import { Button } from "@/components/ui/button";

interface QuoteActionBarProps {
  /** The total with VAT the customer accepts; null while the quote is not fully priced. */
  total: number | null | undefined;
  pending: boolean;
  onAccept: () => void;
  onRequestChanges: () => void;
}

/**
 * The customer's two answers to a SENT quote, stuck to the bottom of the screen while the page scrolls
 * (UX round 3, K7: "Chấp nhận báo giá" sat 1.274 px down a phone). Accepting opens the same confirmation as
 * the panel's button; the panel keeps the address and the money breakdown the confirmation repeats.
 * On desktop the account column is the scroller and sticky offsets start inside its lg:py-8, so -bottom-8
 * docks the bar at the column's bottom edge with nothing scrolling below it.
 */
export function QuoteActionBar({
  total,
  pending,
  onAccept,
  onRequestChanges,
}: QuoteActionBarProps) {
  return (
    <div
      role="region"
      aria-label={L.label}
      className="bg-bg-surface border-border-default sticky bottom-0 z-40 -mx-4 border-t px-4 py-3 shadow-[var(--sh-md)] sm:-mx-6 sm:px-6 lg:-bottom-8 lg:-mx-[var(--account-page-padding)] lg:-mb-8 lg:px-[var(--account-page-padding)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-ink-secondary text-sm">
          {L.total}{" "}
          <span className="font-display text-ink-primary text-base font-bold tabular-nums">
            {total == null ? "—" : formatMoney(total)}
          </span>
        </p>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1 rounded-[var(--r-md)] px-4 sm:flex-none"
            disabled={pending}
            onClick={onRequestChanges}
          >
            {L.requestChanges}
          </Button>
          <Button
            type="button"
            className="min-h-11 flex-1 rounded-[var(--r-md)] px-5 sm:flex-none"
            disabled={pending}
            onClick={onAccept}
          >
            {pending ? L.sending : L.accept}
          </Button>
        </div>
      </div>
    </div>
  );
}
