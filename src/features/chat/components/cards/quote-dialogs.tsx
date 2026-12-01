"use client";

import type { FormEvent } from "react";

import { QUOTE_FIXED_QUANTITIES_HINT } from "@/lib/domain/quote-acceptance";
import { QUOTE_OTHER_ADDRESS_HINT } from "@/lib/domain/quote-delivery-address";
import { UNSELLABLE_QUOTE_NOTICE } from "@/lib/domain/quote-purchasability";
import { formatNumber } from "@/lib/format/number";

import { AcceptDeliveryAddress } from "@/components/storefront/delivery-address";
import { LineGoods } from "@/components/storefront/line-goods";

import type { QuoteCardLine } from "../../card-payloads";
import type { QuotePricing } from "../../types";
import { CardDialog } from "./card-dialog";
import { cardMoney } from "./card-frame";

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
}

/**
 * ACCEPT (16 §4.3 step 7, plan B.2 C10): the quote as Sales proposed it. The lines are read only, since
 * Sales alone decide the quantities (VC-16); the delivery address the fee was priced for comes with the
 * quote read from the BE, and accepting confirms it (VC-8). Another quantity or address is the card's
 * "Yêu cầu sửa". Accepting waits for that read (SF-UX-21); if it fails, the customer is told and may
 * still accept: the quote page shows the same.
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
}: AcceptDialogProps) {
  const money = (amount: number | null | undefined) =>
    amount == null ? "—" : cardMoney(amount, currency);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onAccept();
  };

  return (
    <CardDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Chấp nhận báo giá"
      description={QUOTE_FIXED_QUANTITIES_HINT}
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
      <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
        {lines.map((line) => {
          // The design's name and picture once the quote is read, as on the quote page; the SKU until then.
          const read = pricing?.lines.find((candidate) => candidate.id === line.id);
          return (
            <li key={line.id} className="space-y-1.5 p-3">
              <LineGoods
                prefix={`Dòng ${line.lineNo} · `}
                sku={line.sku}
                designName={read?.designName}
                previewUrl={read?.previewUrl}
                unitsPerCarton={line.unitsPerCarton ?? read?.unitsPerCarton}
              />
              <dl className="text-ink-secondary grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm tabular-nums">
                <dt>Số lượng</dt>
                <dd className="text-ink-primary text-right">
                  {line.cartons == null ? "—" : `${formatNumber(line.cartons)} thùng`}
                  {line.units == null ? "" : ` = ${formatNumber(line.units)} cái`}
                </dd>
                <dt>Đơn giá / cái</dt>
                <dd className="text-ink-primary text-right">{money(line.unitPrice)}</dd>
                <dt>Thành tiền</dt>
                <dd className="text-ink-primary text-right font-medium">{money(line.lineTotal)}</dd>
              </dl>
            </li>
          );
        })}
      </ul>
      {pricing?.deliveryAddress ? (
        <AcceptDeliveryAddress address={pricing.deliveryAddress}>
          <p className="text-ink-secondary text-sm">{QUOTE_OTHER_ADDRESS_HINT}</p>
        </AcceptDeliveryAddress>
      ) : null}
      {pricing ? null : (
        <p className="text-ink-secondary text-sm" role="status">
          {pricingFailed
            ? "Chưa tải được chi tiết báo giá. Bạn có thể xem địa chỉ giao trên trang báo giá trước khi chấp nhận."
            : "Đang tải chi tiết báo giá…"}
        </p>
      )}
      <dl className="border-border-default flex justify-between gap-4 border-t pt-3 text-sm">
        <dt className="text-ink-primary font-semibold">Tổng có VAT</dt>
        <dd className="text-ink-primary font-semibold tabular-nums">{money(total)}</dd>
      </dl>
    </CardDialog>
  );
}
