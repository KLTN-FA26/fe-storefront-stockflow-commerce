import { Button } from "@/components/ui/button";
import type { ChangeRequestHint as Hint } from "@/lib/domain/quote-acceptance";

/**
 * A sentence telling the customer how to ask for a change, its action words a link-styled button that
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
    <p className="text-ink-secondary text-sm">
      {hint.before}
      {onRequestChanges ? (
        <Button
          type="button"
          variant="link"
          className="text-accent h-auto p-0 align-baseline text-sm font-medium underline underline-offset-2"
          disabled={disabled}
          onClick={onRequestChanges}
        >
          {hint.action}
        </Button>
      ) : (
        <span className="text-ink-primary font-medium">{hint.action}</span>
      )}
      {hint.after}
    </p>
  );
}
