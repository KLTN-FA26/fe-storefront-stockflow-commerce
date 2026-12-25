import type { ChangeRequestHint as Hint } from "@/lib/domain/quote-acceptance";

/**
 * A sentence telling the customer how to ask for a change, its action words a button that
 * opens the change request (HOP-DONG-API §6). Without `onRequestChanges` the words stay plain text.
 * The button is inline in the sentence, so it keeps the text's height (WCAG 2.5.8 inline exception).
 */
export function ChangeRequestHint({
  hint,
  onRequestChanges,
  disabled = false,
}: {
  hint: Hint;
  onRequestChanges?: (() => void) | undefined;
  disabled?: boolean | undefined;
}) {
  return (
    <p className="text-ink-secondary text-note">
      {hint.before}
      {onRequestChanges ? (
        <button
          type="button"
          className="text-ink-primary font-semibold underline underline-offset-4 disabled:opacity-60"
          disabled={disabled}
          onClick={onRequestChanges}
        >
          {hint.action}
        </button>
      ) : (
        <span className="text-ink-primary font-semibold">{hint.action}</span>
      )}
      {hint.after}
    </p>
  );
}
