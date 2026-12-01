"use client";

import { useState } from "react";

import { Alert, ConfirmDialog } from "@/components/shared";
import { AcceptDeliveryAddress } from "@/components/storefront/delivery-address";
import { Button } from "@/components/ui/button";
import { QUOTE_FIXED_QUANTITIES_HINT } from "@/lib/domain/quote-acceptance";
import { QUOTE_OTHER_ADDRESS_HINT } from "@/lib/domain/quote-delivery-address";
import { formatMoney } from "@/lib/format/money";

import { describeQuoteError, isToastedQuoteError } from "../errors";
import { deliveryAddressText, shownTotals } from "../selectors";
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
 * fee was priced for (VC-8). Another quantity or address is a change request; the total is the BE's.
 */
export function QuoteAcceptPanel({
  quote,
  pending,
  error,
  onAccept,
  onRequestChanges,
}: QuoteAcceptPanelProps) {
  const [confirming, setConfirming] = useState(false);
  const total = shownTotals(quote)?.total;
  const money = total == null ? "—" : formatMoney(total);
  const deliveryAddress = deliveryAddressText(quote);

  return (
    <section className={`${QUOTE_CARD} space-y-4`} aria-labelledby="quote-accept-heading">
      <div>
        <h2
          id="quote-accept-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Chấp nhận báo giá
        </h2>
        <p className="text-ink-secondary mt-1 text-sm">{QUOTE_FIXED_QUANTITIES_HINT}</p>
      </div>
      {quote.deliveryAddress ? (
        <AcceptDeliveryAddress address={quote.deliveryAddress}>
          <p className="text-ink-secondary text-sm">{QUOTE_OTHER_ADDRESS_HINT}</p>
        </AcceptDeliveryAddress>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        className="text-accent hover:text-accent -my-2 -ml-2 h-11 rounded-[var(--r-md)] px-2 text-sm font-medium hover:bg-transparent hover:underline"
        disabled={pending}
        onClick={onRequestChanges}
      >
        Yêu cầu sửa báo giá
      </Button>
      <dl className="border-border-default flex items-baseline justify-between gap-4 border-t pt-3 text-sm">
        <dt className="text-ink-primary font-semibold">Tổng có VAT</dt>
        <dd className="font-display text-ink-primary text-lg font-bold tabular-nums">{money}</dd>
      </dl>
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
        description={`Tổng có VAT ${money}.${deliveryAddress ? ` Giao tới: ${deliveryAddress}.` : ""} Sau khi bạn chấp nhận, Sale sẽ lập đơn và gửi hợp đồng để ký. ${ACCEPT_NOTHING_PAID}`}
        confirmLabel="Chấp nhận"
        variant="default"
        onConfirm={onAccept}
      />
    </section>
  );
}
