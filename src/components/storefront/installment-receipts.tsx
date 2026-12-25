"use client";

import { ChevronDown } from "lucide-react";

import { describeApiError } from "@/lib/api/describe-error";
import { cn } from "@/lib/cn";
import { getMyPaymentConfirmation } from "@/lib/documents";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { installmentTitle, useMyInstallment, type Installment } from "@/lib/installments";

import { DocumentDownloadButton } from "./document-download-button";

/** The receipts that paid one installment, each with its payment confirmation (document 5c). */
function ReceiptList({ installment }: { installment: Installment }) {
  const query = useMyInstallment(installment.installmentId);
  if (query.isPending) {
    // As high as the one line most of them have.
    return <p className="text-ink-secondary flex min-h-15 items-center">Đang tải…</p>;
  }
  if (query.error && !query.data) {
    return (
      <p role="alert" className="text-danger-ink">
        {describeApiError(query.error)}
      </p>
    );
  }
  const receipts = (query.data?.receipts ?? []).filter((receipt) => receipt.status !== "VOIDED");
  if (receipts.length === 0) {
    return <p className="text-ink-secondary">Chưa có khoản thanh toán nào được ghi nhận.</p>;
  }
  const { paidAt, paidAmount, currency } = installment;
  const saidAbove = ({ amount, receivedOn }: (typeof receipts)[number]) =>
    amount === paidAmount && !!paidAt && formatDate(receivedOn) === formatDate(paidAt);
  return (
    <ul className="divide-border-default divide-y" aria-label="Các khoản đã thanh toán">
      {receipts.map((receipt) => (
        <li
          key={receipt.receiptId}
          className="flex flex-wrap items-center gap-x-6 gap-y-2 py-2 tabular-nums"
        >
          {/* Paid at once: the installment has said how much and when. */}
          {saidAbove(receipt) ? null : (
            <>
              <span className="font-semibold">{formatMoney(receipt.amount, currency)}</span>
              <span>{formatDate(receipt.receivedOn)}</span>
            </>
          )}
          <span className="text-ink-secondary mr-auto">
            Mã giao dịch <span className="text-ink-primary">{receipt.reference}</span>
          </span>
          <DocumentDownloadButton
            kind="paymentConfirmation"
            size="sm"
            label="Phiếu xác nhận thanh toán"
            ariaLabel={`Tải phiếu xác nhận thanh toán ${receipt.reference}`}
            load={() =>
              getMyPaymentConfirmation(
                installment.installmentId,
                receipt.receiptId,
                receipt.reference,
              )
            }
          />
        </li>
      ))}
    </ul>
  );
}

const panelIdOf = (installment: Installment) => `installment-receipts-${installment.installmentId}`;

/** Opens and closes the receipts of an installment that received money; what it opens is `ReceiptsPanel`. */
export function ReceiptsToggle({
  installment,
  open,
  onToggle,
  bare = false,
  className,
}: {
  installment: Installment;
  open: boolean;
  onToggle: () => void;
  /** At the end of a row that folds, in a list of them: the arrow alone; those who hear the page are told whose. */
  bare?: boolean;
  className?: string;
}) {
  const words = open ? "Ẩn các lần đã thanh toán" : "Các lần đã thanh toán";
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={panelIdOf(installment)}
      aria-label={
        bare
          ? `${words}, ${installmentTitle(installment)}, đơn ${installment.orderNumber}`
          : undefined
      }
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-left",
        bare ? "w-11 justify-center" : "w-fit",
        className,
      )}
      onClick={onToggle}
    >
      {bare ? null : words}
      <ChevronDown
        aria-hidden
        className={cn(
          "size-4 shrink-0 transition-transform motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </button>
  );
}

/** The receipts themselves (GET /installments/me/{id}), read once they are asked for. */
export function ReceiptsPanel({
  installment,
  className,
}: {
  installment: Installment;
  className?: string;
}) {
  return (
    <div id={panelIdOf(installment)} className={className}>
      <ReceiptList installment={installment} />
    </div>
  );
}
