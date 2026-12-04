"use client";

import type { FormEvent } from "react";

import { QUOTE_FIXED_QUANTITIES_NOTE, quoteChangeRequestHint } from "@/lib/domain/quote-acceptance";
import { hasDeliveryAddress } from "@/lib/domain/quote-delivery-address";
import { chargesShipping, quoteBreakdownFees } from "@/lib/domain/quote-fees";
import { UNSELLABLE_QUOTE_NOTICE } from "@/lib/domain/quote-purchasability";
import { formatNumber } from "@/lib/format/number";

import { ChangeRequestHint } from "@/components/storefront/change-request-hint";
import { AcceptDeliveryAddress } from "@/components/storefront/delivery-address";
import { QuoteMoneyBreakdown } from "@/components/storefront/quote-money-breakdown";
import { ShippingFeeDetail } from "@/components/storefront/shipping-fee-detail";

import type { QuoteCardLine } from "../../card-payloads";
import type { QuotePricing } from "../../types";
import { CardDialog } from "./card-dialog";
import { cardMoney } from "./card-frame";
import { QuoteAcceptLines } from "./quote-accept-lines";

interface AcceptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The card's lines, accepted as proposed. */
  lines: readonly QuoteCardLine[];
  /** The card's proposed total with VAT; absent while the quote is not priced. */
  total?: number | null | undefined;
  pending: boolean;
  error: string | null;
  /** Design names and the delivery address from `GET /quotes/{id}`; undefined while loading or when it failed. */
  pricing: QuotePricing | undefined;
  pricingFailed: boolean;
  /** A line can no longer be bought (WF-02 FE-1): accepting is blocked, the dialog says why. */
  unsellable?: boolean | undefined;
  currency?: string | null | undefined;
  onAccept: () => void;
  /** Opens the card's change request; absent when the card does not offer it. */
  onRequestChanges?: (() => void) | undefined;
}

/**
 * ACCEPT (16 §4.3 step 7, plan B.2 C10): the quote as Sales proposed it. The lines are read only, since
 * Sales alone decide the quantities (VC-16). The money breakdown (goods, each fee line, VAT, total; 14
 * BR-09, VC-1) and the delivery address the fee was priced for (VC-8) come with the quote read from the
 * BE. Another quantity or address is a change request, which the hint's "Yêu cầu sửa" opens. Accepting
 * waits for that read (SF-UX-21); if it fails, the customer is told and may still accept: the quote page
 * shows the same.
 */
export function AcceptQuoteDialog({
  open,
  onOpenChange,
  lines,
  total,
  pending,
  error,
  pricing,
  pricingFailed,
  unsellable = false,
  currency,
  onAccept,
  onRequestChanges,
}: AcceptDialogProps) {
  const cardAmount = (amount: number) => cardMoney(amount, currency);
  const money = (amount: number | null | undefined) => (amount == null ? "—" : cardAmount(amount));
  const address = hasDeliveryAddress(pricing?.deliveryAddress)
    ? (pricing?.deliveryAddress ?? null)
    : null;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onAccept();
  };

  return (
    <CardDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Chấp nhận báo giá"
      description={QUOTE_FIXED_QUANTITIES_NOTE}
      confirm="Chấp nhận báo giá"
      pending={pending}
      confirmDisabled={unsellable || (!pricing && !pricingFailed)}
      error={error}
      onSubmit={submit}
    >
      {unsellable ? (
        <p role="alert" className="text-warning-ink text-sm">
          {UNSELLABLE_QUOTE_NOTICE}
        </p>
      ) : null}
      <QuoteAcceptLines lines={lines} pricing={pricing} money={money} />
      {address ? (
        <AcceptDeliveryAddress
          address={address}
          chargesShipping={pricing ? chargesShipping(pricing.fees) : true}
        />
      ) : null}
      <ChangeRequestHint
        hint={quoteChangeRequestHint(address !== null)}
        onRequestChanges={onRequestChanges}
        disabled={pending}
      />
      {pricing ? (
        <QuoteMoneyBreakdown
          subtotal={pricing.proposed?.subtotal}
          fees={quoteBreakdownFees(pricing.fees, cardAmount, formatNumber)}
          tax={pricing.proposed?.tax}
          total={pricing.proposed?.total ?? total}
          money={cardAmount}
          className="border-border-default border-t pt-3"
        />
      ) : null}
      {pricing?.shippingFeeDetail ? (
        <ShippingFeeDetail
          detail={pricing.shippingFeeDetail}
          money={cardAmount}
          className="border-border-default border-t pt-3"
        />
      ) : null}
      {pricing ? null : (
        <>
          <p className="text-ink-secondary text-sm" role="status">
            {pricingFailed
              ? "Chưa tải được chi tiết báo giá (các khoản phí, địa chỉ giao). Bạn có thể xem trên trang báo giá trước khi chấp nhận."
              : "Đang tải chi tiết báo giá…"}
          </p>
          <dl className="border-border-default flex justify-between gap-4 border-t pt-3 text-sm">
            <dt className="text-ink-primary font-semibold">Tổng có VAT</dt>
            <dd className="text-ink-primary font-semibold tabular-nums">{money(total)}</dd>
          </dl>
        </>
      )}
    </CardDialog>
  );
}
