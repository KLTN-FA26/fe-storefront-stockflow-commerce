"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "cn";

import { InstallmentReceipts } from "@/components/storefront/installment-receipts";
import { TONE_BADGE_CLASSES } from "@/components/storefront/tone-badge";
import { InstallmentTransferSection } from "@/components/storefront/transfer-instructions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import {
  installmentDueNote,
  installmentMilestoneNote,
  installmentStatusMeta,
  installmentTitle,
  isPayable,
  type Installment,
} from "@/lib/installments";

/** The row's DOM id: the status hero's "Thanh toán đợt n" scrolls to it (SF-UX-29). */
export const installmentRowId = (installmentId: string) => `installment-${installmentId}`;

/** When the installment is wanted, in the customer's words. */
function dueText(installment: Installment): string | null {
  if (installment.dueDate) {
    const hold = installmentDueNote(installment);
    return hold
      ? `Hạn ${formatDate(installment.dueDate)}. ${hold}`
      : `Hạn ${formatDate(installment.dueDate)}`;
  }
  if (installment.status === "PAID" || installment.status === "CANCELLED") return null;
  // P8 (15 BR-38): a remainder has no due day until its batch is delivered in full.
  const note = installmentDueNote(installment);
  if (note) return note;
  // 15 §4.1: BEFORE_DELIVERY has no due day; it holds the handover until paid.
  if (installment.milestone === "BEFORE_DELIVERY") return "Cần thanh toán trước khi giao hàng";
  if (installment.milestone === "AFTER_DELIVERY") return "Đến hạn sau khi giao hàng";
  return null;
}

/**
 * One installment of the order's contract: what it is for, its amount and what is still owed, its
 * standing (overdue in danger) and, while it still owes money, a toggle for its transfer details -
 * asked from the BE only when opened. Open or closed is the payment card's to say: it opens the one
 * due now, and the status hero opens one too.
 */
export function OrderInstallmentRow({
  installment,
  open,
  onOpenChange,
}: {
  installment: Installment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const money = (amount: number) => formatMoney(amount, installment.currency);
  const meta = installmentStatusMeta(installment);
  // A fee item's milestone would only repeat its name (WF-02 FE-7).
  const subtitle = [
    installmentMilestoneNote(installment),
    installment.deliveryBatchSeq ? `đợt giao ${installment.deliveryBatchSeq}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const payable = isPayable(installment);
  const due = dueText(installment);
  const panelId = `installment-transfer-${installment.installmentId}`;

  return (
    <li
      id={installmentRowId(installment.installmentId)}
      tabIndex={-1}
      data-overdue={installment.overdue || undefined}
      className={cn(
        "focus-visible:ring-accent scroll-mt-[var(--sticky-top)] space-y-2 rounded-[var(--r-md)] border p-3 text-sm focus:outline-none focus-visible:ring-2",
        installment.overdue ? "border-danger/40 bg-danger/5" : "border-border-default",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-ink-primary font-semibold">{installmentTitle(installment)}</p>
          {subtitle ? <p className="text-ink-secondary">{subtitle}</p> : null}
        </div>
        <Badge
          data-tone={meta.tone}
          className={cn(
            "h-7 shrink-0 rounded-full px-3 font-semibold",
            TONE_BADGE_CLASSES[meta.tone],
          )}
        >
          {meta.label}
        </Badge>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
        <div>
          <dt className="text-ink-secondary">Số tiền</dt>
          <dd className="text-ink-primary font-medium tabular-nums">{money(installment.amount)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-ink-secondary">Còn phải trả</dt>
          <dd
            className={cn(
              "font-semibold tabular-nums",
              installment.overdue ? "text-danger-ink" : "text-ink-primary",
            )}
          >
            {money(installment.outstanding)}
          </dd>
        </div>
      </dl>
      {(installment.reducedAmount ?? 0) > 0 ? (
        <p className="text-ink-secondary">
          Đã giảm{" "}
          <span className="text-ink-primary font-medium tabular-nums">
            {money(installment.reducedAmount ?? 0)}
          </span>{" "}
          do đóng phần hàng chưa giao hoặc hàng trả / hoàn về.
        </p>
      ) : null}
      {due ? (
        <p
          className={cn(installment.overdue ? "text-danger-ink font-medium" : "text-ink-secondary")}
        >
          {due}
        </p>
      ) : null}
      {payable ? (
        <>
          <Button
            type="button"
            variant="outline"
            aria-expanded={open}
            aria-controls={panelId}
            className="min-h-11 w-full justify-between rounded-[var(--r-md)] px-3"
            onClick={() => onOpenChange(!open)}
          >
            {open ? "Ẩn thông tin chuyển khoản" : "Xem thông tin chuyển khoản"}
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
      ) : null}
      <InstallmentReceipts installment={installment} />
    </li>
  );
}
