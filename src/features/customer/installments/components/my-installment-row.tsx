"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";

import { InstallmentReceipts } from "@/components/storefront/installment-receipts";
import { ToneBadge, TONE_BADGE_CLASSES } from "@/components/storefront/tone-badge";
import { InstallmentTransferSection } from "@/components/storefront/transfer-instructions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import {
  REMAINDER_TEXT,
  installmentDueNote,
  installmentStatusMeta,
  installmentTitle,
  isRemainder,
  isPayable,
  isDueNow,
  type Installment,
} from "@/lib/installments";
import { milestoneText } from "../milestone-text";

function Cell({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-secondary">{label}</dt>
      <dd
        className={cn(
          "tabular-nums",
          strong ? "text-danger-ink font-semibold" : "text-ink-primary font-medium",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/** "Chuyển khoản": the transfer details of an owing installment, asked from the BE when opened. */
function TransferDisclosure({
  installment,
  open,
  onOpenChange,
}: {
  installment: Installment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const panelId = `my-installment-transfer-${installment.installmentId}`;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${open ? "Ẩn" : "Xem"} thông tin chuyển khoản ${installmentTitle(installment)}, đơn ${installment.orderNumber}`}
        className="min-h-11 w-full justify-between rounded-[var(--r-md)] px-3 sm:w-auto sm:gap-3"
        onClick={() => onOpenChange(!open)}
      >
        {open ? "Ẩn chuyển khoản" : "Chuyển khoản"}
        <ChevronDown
          aria-hidden
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </Button>
      {open ? (
        <div id={panelId}>
          <InstallmentTransferSection installmentId={installment.installmentId} />
        </div>
      ) : null}
    </>
  );
}

/**
 * One installment of the customer's contracts: which order and contract, what it is for, the money,
 * its due day and standing - an overdue one highlighted (overdue is a flag, WF-05 fix plan §8). With
 * `withTransfer` (the "Thanh toán" page, SF-UX-39) an owing one opens its transfer details in place;
 * otherwise the order page holds them, and the row links there.
 */
export function MyInstallmentRow({
  installment,
  withTransfer = false,
  open: controlledOpen,
  onOpenChange,
  invoiceHref,
  deepLinked = false,
  grouped = false,
}: {
  installment: Installment;
  withTransfer?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  invoiceHref?: string | undefined;
  deepLinked?: boolean;
  /** Under a group header that already names the order and contract: do not repeat them on the row. */
  grouped?: boolean;
}) {
  const [ownOpen, setOwnOpen] = useState(deepLinked);
  const open = controlledOpen ?? ownOpen;
  const changeOpen = onOpenChange ?? setOwnOpen;
  useEffect(() => {
    if (deepLinked || controlledOpen) {
      const row = document.getElementById(`installment-${installment.installmentId}`);
      row?.scrollIntoView?.({ behavior: "smooth", block: "center" });
      row?.focus({ preventScroll: true });
    }
  }, [deepLinked, controlledOpen, installment.installmentId]);
  const money = (amount: number) => formatMoney(amount, installment.currency);
  const meta = installmentStatusMeta(installment);
  const underReview = isPayable(installment) && (installment.receivedUnderReview ?? 0) > 0;
  const overdue = installment.overdue;
  return (
    <li
      id={`installment-${installment.installmentId}`}
      tabIndex={-1}
      data-overdue={overdue || undefined}
      className={cn(
        "space-y-2 rounded-[var(--r-md)] border p-3 text-sm sm:p-4",
        // Overdue is flagged by its badge and a red edge, not a red-washed block.
        "bg-bg-surface border-border-default",
        overdue && "border-l-danger border-l-2",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          {grouped ? null : (
            <Link
              href={STORE_ROUTES.account.orders.detail(installment.orderId)}
              className="text-accent focus-visible:ring-accent inline-flex min-h-11 items-center rounded font-semibold underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              Đơn <span className="ml-1 font-mono">{installment.orderNumber}</span>
            </Link>
          )}
          <p className="text-ink-secondary">
            <span>{installmentTitle(installment)}</span>
            {milestoneText(installment) ? <> · {milestoneText(installment)}</> : null}
          </p>
          {grouped ? null : (
            <Link
              className="text-accent inline-flex min-h-11 items-center font-mono text-xs hover:underline"
              href={`${STORE_ROUTES.account.orders.detail(installment.orderId)}?tab=contract`}
            >
              HĐ {installment.contractNumber}
            </Link>
          )}
          {invoiceHref ? (
            <Link
              className={cn(
                "text-accent inline-flex min-h-11 items-center text-xs hover:underline",
                !grouped && "ml-3",
              )}
              href={invoiceHref}
            >
              Hóa đơn
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {underReview ? (
            <ToneBadge
              tone="info"
              size="sm"
              label={`Đã nhận ${money(installment.receivedUnderReview ?? 0)}, đang kiểm`}
            />
          ) : null}
          <Badge
            className={cn("h-7 rounded-full px-3 font-semibold", TONE_BADGE_CLASSES[meta.tone])}
          >
            {meta.label}
          </Badge>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        <Cell label="Số tiền" value={money(installment.amount)} />
        <Cell label="Đã thanh toán" value={money(installment.paidAmount)} />
        {/* audit r2 money L-5: Số tiền − Đã thanh toán ≠ Còn phải trả khi đợt đã được giảm (đóng phần còn lại, hàng trả / hoàn về) */}
        {(installment.reducedAmount ?? 0) > 0 ? (
          <Cell label="Đã giảm" value={money(installment.reducedAmount ?? 0)} />
        ) : null}
        <Cell label="Còn phải trả" value={money(installment.outstanding)} strong={overdue} />
        <Cell
          label="Hạn thanh toán"
          value={
            installment.dueDate
              ? formatDate(installment.dueDate)
              : isRemainder(installment)
                ? REMAINDER_TEXT.noDueDate
                : "Chưa có"
          }
          strong={overdue}
        />
      </dl>
      {installmentDueNote(installment) ? (
        <p className="text-ink-secondary">{installmentDueNote(installment)}</p>
      ) : null}
      {installment.milestone === "BEFORE_DELIVERY" && isDueNow(installment) ? (
        <Badge variant="outline">Chờ thanh toán để giao</Badge>
      ) : null}
      {withTransfer && isPayable(installment) ? (
        <TransferDisclosure installment={installment} open={open} onOpenChange={changeOpen} />
      ) : null}
      {withTransfer ? <InstallmentReceipts installment={installment} /> : null}
    </li>
  );
}
