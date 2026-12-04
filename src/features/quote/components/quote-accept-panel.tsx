"use client";

import { Alert, ConfirmDialog } from "@/components/shared";
import { ChangeRequestHint } from "@/components/storefront/change-request-hint";
import { AcceptDeliveryAddress } from "@/components/storefront/delivery-address";
import { QuoteMoneyBreakdown } from "@/components/storefront/quote-money-breakdown";
import { QUOTE_FIXED_QUANTITIES_NOTE, quoteChangeRequestHint } from "@/lib/domain/quote-acceptance";
import { chargesShipping } from "@/lib/domain/quote-fees";
import { hasDeliveryAddress } from "@/lib/domain/quote-delivery-address";
import { formatMoney } from "@/lib/format/money";

import { describeQuoteError, isToastedQuoteError } from "../errors";
import { breakdownFees, deliveryAddressText, shownTotals } from "../selectors";
import type { Quote } from "../types";
import { QUOTE_CARD } from "./quote-lines";

interface QuoteAcceptPanelProps {
  quote: Quote;
  pending: boolean;
  /** The last refusal of the acceptance, shown here in the BE's words. */
  error: unknown;
  onAccept: () => void;
  onRequestChanges: () => void;
  /** The confirmation is open: asked from the page's action bar (K7), which holds the two buttons. */
  confirming: boolean;
  onConfirmingChange: (open: boolean) => void;
  /**
   * What accepting does, said in the confirmation; a supplementary quote amends its order and has
   * the contract drawn up again (flow audit §6.4). The standard sentence otherwise.
   */
  acceptEffect?: string;
}

/** What accepting commits to, and what it does not (SF-UX-20): nothing is paid at this step. */
export const ACCEPT_NOTHING_PAID =
  "Bạn chưa phải thanh toán ở bước này; lịch thanh toán (đặt cọc, các đợt) nằm trong hợp đồng Sale gửi để ký.";

/**
 * What accepting a SENT quote commits to (14 §4.1 step 4, plan D2) as Sales proposed it: the lines above are read only,
 * since Sales alone decide the quantities (VC-16), and accepting also confirms the delivery address the
 * fee was priced for (VC-8). Another quantity or address is a change request: the hint's "Yêu cầu sửa"
 * opens it, as the action bar's button does. The money is the BE's, broken down (14 BR-09, VC-1). The two
 * answers themselves are the page's sticky action bar (UX round 3, K7), which opens the confirmation here.
 */
export function QuoteAcceptPanel({
  quote,
  pending,
  error,
  onAccept,
  onRequestChanges,
  acceptEffect,
  confirming,
  onConfirmingChange,
}: QuoteAcceptPanelProps) {
  const totals = shownTotals(quote);
  const total = totals?.total == null ? "—" : formatMoney(totals.total);
  const deliveryAddress = deliveryAddressText(quote);
  const address = hasDeliveryAddress(quote.deliveryAddress) ? quote.deliveryAddress : null;

  return (
    <section className={`${QUOTE_CARD} space-y-4`} aria-labelledby="quote-accept-heading">
      <div>
        <h2
          id="quote-accept-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Chấp nhận báo giá
        </h2>
        <p className="text-ink-secondary mt-1 text-sm">{QUOTE_FIXED_QUANTITIES_NOTE}</p>
      </div>
      {acceptEffect ? <p className="text-ink-primary text-sm font-medium">{acceptEffect}</p> : null}
      {address ? (
        <AcceptDeliveryAddress address={address} chargesShipping={chargesShipping(quote.fees)} />
      ) : null}
      <ChangeRequestHint
        hint={quoteChangeRequestHint(address !== null)}
        onRequestChanges={onRequestChanges}
        disabled={pending}
      />
      <QuoteMoneyBreakdown
        subtotal={totals?.subtotal}
        fees={breakdownFees(quote.fees)}
        tax={totals?.tax}
        total={totals?.total}
        money={formatMoney}
        className="border-border-default border-t pt-3"
      />
      {error && !isToastedQuoteError(error) ? (
        <div role="alert">
          <Alert tone="danger" title="Chưa chấp nhận được báo giá.">
            {describeQuoteError(error)}
          </Alert>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirming}
        onOpenChange={onConfirmingChange}
        title={`Chấp nhận báo giá ${quote.quoteNumber}?`}
        description={`Tổng có VAT ${total}.${deliveryAddress ? ` Giao tới: ${deliveryAddress}.` : ""} ${acceptEffect ?? "Sau khi bạn chấp nhận, Sale sẽ lập đơn và gửi hợp đồng để ký."} ${ACCEPT_NOTHING_PAID}`}
        confirmLabel="Chấp nhận"
        variant="default"
        onConfirm={onAccept}
      />
    </section>
  );
}
