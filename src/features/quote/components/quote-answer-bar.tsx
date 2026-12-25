import { QUOTE_ACTION_BAR as L } from "@/constants/quote-action-bar";
import { cta } from "@/components/storefront/cta";
import { DecisionBar } from "@/components/storefront/desk/decision-bar";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

interface QuoteAnswerBarProps {
  /** The total with VAT the customer accepts; null while the quote is not fully priced. */
  total: number | null | undefined;
  /** What a supplementary quote does to its order's total, said in its place. */
  change: string | null;
  /** Until when the sum stands. */
  validUntil: string;
  pending: boolean;
  onAccept: () => void;
  onRequestChanges: () => void;
}

/** The customer's two answers to a SENT quote, in reach however long the quote is (UX round 3, K7). */
export function QuoteAnswerBar({
  total,
  change,
  validUntil,
  pending,
  onAccept,
  onRequestChanges,
}: QuoteAnswerBarProps) {
  return (
    <DecisionBar
      label={L.label}
      tone="moss"
      actions={
        <>
          <button
            type="button"
            className={cta({ size: "screen", look: "outline" })}
            disabled={pending}
            onClick={onRequestChanges}
          >
            {L.requestChanges}
          </button>
          <button
            type="button"
            className={cta({ size: "screen" })}
            disabled={pending}
            onClick={onAccept}
          >
            {pending ? L.sending : L.accept}
          </button>
        </>
      }
    >
      {change ? (
        <p className="text-sub font-semibold tabular-nums">{change}</p>
      ) : (
        <p className="text-support">
          {L.total}{" "}
          <span className="text-sub ml-1 font-semibold whitespace-nowrap tabular-nums">
            {total == null ? "—" : formatMoney(total)}
          </span>
        </p>
      )}
      <p className="text-note text-ink-secondary tabular-nums">
        Hiệu lực đến {formatDate(validUntil)}
      </p>
    </DecisionBar>
  );
}
