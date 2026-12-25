import { ChangeRequestHint } from "@/components/storefront/change-request-hint";
import { QUOTE_FIXED_QUANTITIES_NOTE, quoteChangeRequestHint } from "@/lib/domain/quote-acceptance";
import { hasDeliveryAddress } from "@/lib/domain/quote-delivery-address";

import type { Quote } from "../types";

/** Beside an answer to the quote: the quantities are ours to set (VC-16), so another one or another address is asked for as a change (VC-8). */
export function QuoteNext({
  quote,
  pending,
  onRequestChanges,
}: {
  quote: Pick<Quote, "deliveryAddress">;
  pending: boolean;
  onRequestChanges: () => void;
}) {
  return (
    <section aria-labelledby="quote-next-heading" className="desk-block text-note space-y-3">
      <h2 id="quote-next-heading" className="text-support font-semibold">
        Quý khách muốn đổi?
      </h2>
      <p className="text-pretty">{QUOTE_FIXED_QUANTITIES_NOTE}</p>
      <ChangeRequestHint
        hint={quoteChangeRequestHint(hasDeliveryAddress(quote.deliveryAddress))}
        onRequestChanges={onRequestChanges}
        disabled={pending}
      />
    </section>
  );
}
