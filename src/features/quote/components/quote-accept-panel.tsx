"use client";

import { useState } from "react";

import { Alert, ConfirmDialog } from "@/components/shared";
import { ChangeRequestHint } from "@/components/storefront/change-request-hint";
import { AcceptDeliveryAddress } from "@/components/storefront/delivery-address";
import { QuoteMoneyBreakdown } from "@/components/storefront/quote-money-breakdown";
import { Button } from "@/components/ui/button";
import { QUOTE_FIXED_QUANTITIES_NOTE, quoteChangeRequestHint } from "@/lib/domain/quote-acceptance";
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
}

/** What accepting commits to, and what it does not (SF-UX-20): nothing is paid at this step. */
export const ACCEPT_NOTHING_PAID =
  "Bạn chưa phải thanh toán ở bước này; lịch thanh toán (đặt cọc, các đợt) nằm trong hợp đồng Sale gửi để ký.";

/**
 * Accepting a SENT quote (14 §4.1 step 4, plan D2) as Sales proposed it: the lines above are read only,
 * since Sales alone decide the quantities (VC-16), and accepting also confirms the delivery address the
 * fee was priced for (VC-8). Another quantity or address is a change request: the hint's "Yêu cầu sửa"
 * opens it, as the action row's button does. The money is the BE's, broken down (14 BR-09, VC-1).
 */
export function QuoteAcceptPanel({
  quote,
  pending,
  error,
  onAccept,
  onRequestChanges,
}: QuoteAcceptPanelProps) {
  const [confirming, setConfirming] = useState(false);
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
      {address ? <AcceptDeliveryAddress address={address} /> : null}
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
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          disabled={pending}
          onClick={onRequestChanges}
        >
          Yêu cầu sửa
        </Button>
        <Button
          type="button"
          className="min-h-11 rounded-[var(--r-md)] px-5"
          disabled={pending}
          onClick={() => setConfirming(true)}
        >
          {pending ? "Đang gửi..." : "Chấp nhận báo giá"}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Chấp nhận báo giá ${quote.quoteNumber}?`}
        description={`Tổng có VAT ${total}.${deliveryAddress ? ` Giao tới: ${deliveryAddress}.` : ""} Sau khi bạn chấp nhận, Sale sẽ lập đơn và gửi hợp đồng để ký. ${ACCEPT_NOTHING_PAID}`}
        confirmLabel="Chấp nhận"
        variant="default"
        onConfirm={onAccept}
      />
    </section>
  );
}
