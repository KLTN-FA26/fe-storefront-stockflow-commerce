"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ReceiptsPanel, ReceiptsToggle } from "@/components/storefront/installment-receipts";
import { InstallmentTransferSection } from "@/components/storefront/transfer-instructions";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format/money";
import {
  installmentDueNote,
  installmentTitle,
  isPayable,
  type Installment,
} from "@/lib/installments";

import { quietLink } from "../../shared/links";
import { linkedMark, useLinkedRow } from "../linked-row";
import { receivedOf } from "../received";
import { milestoneText } from "../milestone-text";
import { Reckoning, Standing, UnderReview } from "./installment-standing";

interface MyInstallmentRowProps {
  installment: Installment;
  /** With a way to pay it from here; without, the row only tells how it stands. */
  withTransfer?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  invoiceHref?: string | undefined;
  /** Named by the link the page was opened from: brought into the window and marked. */
  deepLinked?: boolean;
  /** Under a heading that already names the order: do not repeat it on the row. */
  grouped?: boolean;
  /** Where the page keeps its one slip, by id: the row's button shows it there, and nothing opens under the row. */
  slipId?: string;
}

/**
 * One installment: what it is for, how it stands and until when, what is left to pay, and the way to pay it. A line parts
 * it from the next. The order's page opens the slip under the row; the payments page keeps one slip beside its list.
 */
export function MyInstallmentRow({
  installment,
  withTransfer = false,
  open: controlledOpen,
  onOpenChange,
  invoiceHref,
  deepLinked = false,
  grouped = false,
  slipId,
}: MyInstallmentRowProps) {
  const [ownOpen, setOwnOpen] = useState(deepLinked);
  const open = controlledOpen ?? ownOpen;
  const [receiptsOpen, setReceiptsOpen] = useState(false);
  const id = `installment-${installment.installmentId}`;
  useLinkedRow(id, deepLinked);

  const money = (amount: number) => formatMoney(amount, installment.currency);
  const payable = isPayable(installment);
  const pays = withTransfer && payable;
  const received = receivedOf(installment);
  const paidSome = installment.paidAmount > 0;
  // A part of it may have been taken off: beside "Đã thanh toán" stands what was paid.
  const settled = installment.status === "PAID" ? installment.paidAmount : installment.amount;
  const note = installmentDueNote(installment);
  const milestone = milestoneText(installment);
  const named = `thông tin chuyển khoản ${installmentTitle(installment)}, đơn ${installment.orderNumber}`;
  const onSlip = Boolean(slipId) && open;
  const panelId = `my-installment-transfer-${installment.installmentId}`;

  return (
    <li
      id={id}
      tabIndex={-1}
      data-overdue={installment.overdue || undefined}
      data-pays={pays || undefined}
      className="group/row border-border-default text-note scroll-mt-[calc(var(--header-h)+1.5rem)] border-t py-3 focus:outline-none"
    >
      <div className={cn("@container", linkedMark)}>
        {/* Every row of a list keeps the room of the button once one of them has it: the amounts stand in one column. */}
        <div
          className={cn(
            "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1.5 @[46rem]:grid-cols-[minmax(0,1fr)_10rem_minmax(8.5rem,auto)]",
            slipId
              ? "@[46rem]:[ul:has(>[data-pays])_&]:grid-cols-[minmax(0,1fr)_10rem_minmax(8.5rem,auto)_9rem]"
              : "@[46rem]:[ul:has(>[data-pays])_&]:grid-cols-[minmax(0,1fr)_10rem_minmax(8.5rem,auto)_10.5rem]",
          )}
        >
          <div className="min-w-0">
            <p className="text-support font-semibold text-pretty">
              {installmentTitle(installment)}
            </p>
            <p className="text-ink-secondary flex flex-wrap items-center gap-x-4 tabular-nums empty:hidden">
              {grouped ? null : (
                <Link
                  href={STORE_ROUTES.account.orders.detail(installment.orderId)}
                  className={quietLink}
                >
                  Đơn {installment.orderNumber}
                </Link>
              )}
              {milestone ? <span>{milestone}</span> : null}
              {invoiceHref ? (
                <Link href={invoiceHref} className={quietLink}>
                  Hóa đơn
                </Link>
              ) : null}
              {paidSome ? (
                <ReceiptsToggle
                  installment={installment}
                  open={receiptsOpen}
                  onToggle={() => setReceiptsOpen(!receiptsOpen)}
                  className={cn("-my-2.5", quietLink)}
                />
              ) : null}
            </p>
          </div>
          <Standing installment={installment} />
          <p className="text-support text-right font-semibold whitespace-nowrap tabular-nums">
            <span className="sr-only">{payable ? "Còn phải trả " : "Số tiền "}</span>
            {money(payable ? installment.outstanding : settled)}
          </p>
          {pays ? (
            <Button
              type="button"
              // The one whose slip lies beside the list says so, filled, where the others wait outlined.
              variant={onSlip ? "default" : "outline"}
              {...(slipId
                ? { "aria-pressed": open, "aria-controls": slipId }
                : { "aria-expanded": open, "aria-controls": panelId })}
              aria-label={`${onSlip ? "Đang hiện" : open ? "Ẩn" : "Xem"} ${named}`}
              className="order-2 justify-self-end @[46rem]:order-none"
              onClick={() => (onOpenChange ?? setOwnOpen)(slipId ? true : !open)}
            >
              {onSlip ? "Đang hiện" : open ? "Ẩn thông tin" : "Chuyển khoản"}
              {slipId ? null : (
                <ChevronDown
                  aria-hidden
                  className={cn(
                    "size-4 transition-transform motion-reduce:transition-none",
                    open && "rotate-180",
                  )}
                />
              )}
            </Button>
          ) : null}
          <Reckoning installment={installment} />
          <UnderReview installment={installment} />
          {note ? (
            <p className="text-ink-secondary order-3 col-span-full max-w-[38em] text-pretty">
              {note}
            </p>
          ) : null}
          {paidSome && receiptsOpen ? (
            <ReceiptsPanel installment={installment} className="order-3 col-span-full" />
          ) : null}
        </div>
      </div>
      {pays && open && !slipId ? (
        <div
          id={panelId}
          className="animate-in fade-in slide-in-from-top-2 mt-4 mb-3 max-w-[46rem] duration-200 motion-reduce:animate-none"
        >
          <InstallmentTransferSection
            installmentId={installment.installmentId}
            received={received}
          />
        </div>
      ) : null}
    </li>
  );
}
