"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { InstallmentTransferSection } from "@/components/storefront/transfer-instructions";
import { TransferPaper } from "@/components/storefront/transfer-paper";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { installmentTitle, isDueNow, isPayable, type Installment } from "@/lib/installments";

import { GoodsName, useGoods } from "../../shared/goods";
import { receivedOf } from "../received";

/** Where a row's "Chuyển khoản" shows its transfer: the one slip of the page. */
export const SLIP_ID = "payment-slip";

/** All of it stands in the window, stepper included: in a low one the code and the lines come closer. */
export const slipPlace =
  "scroll-mt-[calc(var(--header-h)+1rem)] [--code:clamp(9.5rem,100dvh-35.5rem,11.5rem)] [--line:clamp(2.375rem,(100dvh-35.5rem)/4,2.75rem)]";

/** From one installment to pay to the next: several are paid one after another, each with its own content. */
function Steps({
  rows,
  shown,
  onShow,
}: {
  rows: readonly Installment[];
  shown: Installment;
  onShow: (installmentId: string) => void;
}) {
  const due = isDueNow(shown);
  const alike = rows.filter((row) => isDueNow(row) === due);
  const at = alike.findIndex((row) => row.installmentId === shown.installmentId);
  if (at < 0 || alike.length < 2) return null;
  const step = (by: -1 | 1) => {
    const next = alike[at + by];
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11"
        disabled={!next}
        aria-label={by < 0 ? "Đợt trước" : "Đợt tiếp theo"}
        onClick={() => next && onShow(next.installmentId)}
      >
        {by < 0 ? <ChevronLeft aria-hidden /> : <ChevronRight aria-hidden />}
      </Button>
    );
  };
  return (
    <div className="border-border-default mt-3 -mb-2 flex items-center justify-between gap-3 border-t pt-2">
      <p className="tabular-nums">
        <span className="font-semibold">{formatNumber(at + 1)}</span> trong{" "}
        {formatNumber(alike.length)} đợt {due ? "đến hạn" : "chưa đến hạn"}
      </p>
      <div className="-mr-3 flex">
        {step(-1)}
        {step(1)}
      </div>
    </div>
  );
}

/**
 * The page's one transfer slip, beside the list: the most pressing installment's from the start, then whichever the
 * customer asks for. One paid while its slip lies open stays there and says so, until another is taken.
 */
export function PaymentSlip({
  rows,
  shown,
  onShow,
}: {
  /** All that is still to pay, in the order of the list. */
  rows: readonly Installment[];
  shown: Installment;
  onShow: (installmentId: string) => void;
}) {
  const goods = useGoods(shown.orderId);
  const paper = {
    level: "h2",
    picture: (
      <GoodsPicture
        {...goods.picture}
        sizes="(min-width: 2200px) 128px, 80px"
        className="h-18 w-15 shrink-0 rounded-[var(--r-sm)]"
      />
    ),
    about: (
      <p aria-live="polite" className="text-ink-secondary">
        <span className="line-clamp-1">
          <GoodsName goods={goods} orderNumber={shown.orderNumber} />
        </span>{" "}
        <span className="text-ink-primary block font-medium">{installmentTitle(shown)}</span>
      </p>
    ),
  } as const;

  if (isPayable(shown)) {
    return (
      <div id={SLIP_ID} className={slipPlace}>
        <InstallmentTransferSection
          key={shown.installmentId}
          installmentId={shown.installmentId}
          received={receivedOf(shown)}
          {...paper}
        >
          <Steps rows={rows} shown={shown} onShow={onShow} />
        </InstallmentTransferSection>
      </div>
    );
  }
  const [next] = rows;
  return (
    <div id={SLIP_ID} className={slipPlace}>
      <TransferPaper id={`transfer-${shown.installmentId}`} {...paper}>
        <div role="status" className="border-border-default mt-5 border-t pt-5">
          <p className="text-support font-semibold">Đã nhận đủ tiền</p>
          <p className="text-section font-semibold tabular-nums">
            {formatMoney(shown.paidAmount, shown.currency)}
          </p>
          <p className="text-ink-secondary mt-1 text-pretty">
            {shown.paidAt ? `Ghi nhận ngày ${formatDate(shown.paidAt)}. ` : null}
            Cảm ơn Quý khách.
          </p>
          {next ? (
            <Button type="button" className="mt-4" onClick={() => onShow(next.installmentId)}>
              Trả đợt tiếp theo
            </Button>
          ) : null}
        </div>
      </TransferPaper>
    </div>
  );
}
