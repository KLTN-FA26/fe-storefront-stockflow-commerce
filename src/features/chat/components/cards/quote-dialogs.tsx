"use client";

import { QUOTE_FIXED_QUANTITIES_NOTE, quoteChangeRequestHint } from "@/lib/domain/quote-acceptance";
import {
  deliveryAddressLine,
  hasDeliveryAddress,
  QUOTE_ACCEPT_CONFIRMS_ADDRESS,
  QUOTE_DELIVERY_ADDRESS_LABEL,
} from "@/lib/domain/quote-delivery-address";
import { quoteBreakdownFees } from "@/lib/domain/quote-fees";
import { UNSELLABLE_QUOTE_NOTICE } from "@/lib/domain/quote-purchasability";
import { formatNumber } from "@/lib/format/number";
import { formatPhone } from "@/lib/format/phone";

import { ChangeRequestHint } from "@/components/storefront/change-request-hint";
import { QuoteBatchAmounts } from "@/components/storefront/quote-batch-amounts";
import { QuoteMoneyBreakdown } from "@/components/storefront/quote-money-breakdown";

import { CardDialog } from "./card-dialog";
import { QuoteLines } from "./quote-lines";
import { cardMoney } from "./slip";

import type { QuoteCardLine } from "../../card-payloads";
import type { QuotePricing } from "../../types";
import type { QuoteDeliveryAddress } from "@/lib/domain/quote-delivery-address";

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

/** The quote could not be read whole: what is missing, where to see it, and the total the card carries. */
function TotalOnly({ failed, total }: { failed: boolean; total: string }) {
  return (
    <>
      <p role="status">
        {failed
          ? "Chưa tải được các khoản phí và địa chỉ giao. Quý khách có thể xem ở trang báo giá trước khi chấp nhận."
          : "Đang tải chi tiết báo giá"}
      </p>
      <dl className="flex items-baseline justify-between gap-4">
        <dt className="font-semibold">Tổng có thuế GTGT</dt>
        <dd className="text-sub font-semibold tabular-nums">{total}</dd>
      </dl>
    </>
  );
}

/** Where the goods go, which accepting the quote agrees to (VC-8). */
function AgreedAddress({ address }: { address: QuoteDeliveryAddress }) {
  const recipient = address.recipientName?.trim();
  const phone = address.phone?.trim();
  return (
    <section aria-label={QUOTE_DELIVERY_ADDRESS_LABEL} className="text-note">
      <h3 className="text-support font-semibold">{QUOTE_DELIVERY_ADDRESS_LABEL}</h3>
      <address className="mt-2 not-italic">
        {recipient ? <span className="mr-3 font-semibold">{recipient}</span> : null}
        {phone ? <span className="tabular-nums">{formatPhone(phone)}</span> : null}
        <span className="block">{deliveryAddressLine(address)}</span>
      </address>
      <p className="text-ink-secondary mt-1">{QUOTE_ACCEPT_CONFIRMS_ADDRESS}</p>
    </section>
  );
}

/**
 * ACCEPT (16 §4.3 step 7, plan B.2 C10): the quote as we proposed it. The lines are read only, since we alone decide the
 * quantities (VC-16). The money breakdown (goods, each fee line, VAT, total; 14 BR-09, VC-1), what each batch comes to
 * (indicative) and the delivery address (VC-8) come with the quote read from the BE. Another quantity or address is a
 * change request, which the hint's "Yêu cầu sửa" opens. Accepting waits for that read (SF-UX-21); if it fails, the
 * customer is told and may still accept: the quote page shows the same.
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
  const money = (amount: number) => cardMoney(amount, currency);
  const address = hasDeliveryAddress(pricing?.deliveryAddress)
    ? (pricing?.deliveryAddress ?? null)
    : null;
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
      onSubmit={(event) => {
        event.preventDefault();
        onAccept();
      }}
    >
      {unsellable ? (
        <p role="alert" className="font-semibold">
          {UNSELLABLE_QUOTE_NOTICE}
        </p>
      ) : null}
      <QuoteLines lines={lines} currency={currency} read={pricing} pictured />
      {pricing ? (
        <QuoteMoneyBreakdown
          subtotal={pricing.proposed?.subtotal}
          fees={quoteBreakdownFees(pricing.fees, money, formatNumber)}
          tax={pricing.proposed?.tax}
          total={pricing.proposed?.total ?? total}
          money={money}
        />
      ) : (
        <TotalOnly failed={pricingFailed} total={total == null ? "Chưa có giá" : money(total)} />
      )}
      {pricing ? <QuoteBatchAmounts rows={pricing.batchAmounts} money={money} compact /> : null}
      {address ? <AgreedAddress address={address} /> : null}
      <ChangeRequestHint
        hint={quoteChangeRequestHint(address !== null)}
        onRequestChanges={onRequestChanges}
        disabled={pending}
      />
    </CardDialog>
  );
}
