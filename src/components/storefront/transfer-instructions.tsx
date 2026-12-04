"use client";

import { RefreshCw } from "lucide-react";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
// The chat's transfer card draws the same BE payload; reused as is, not copied.
import { VietQrCode } from "@/features/chat/components/cards/viet-qr-code";
import { describeApiError } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import {
  INSTALLMENT_NOT_PAYABLE_CODE,
  TRANSFER_UNAVAILABLE_CODE,
  useMyInstallmentTransfer,
  type InstallmentTransfer,
} from "@/lib/installments";

import { CopyFieldButton } from "./copy-field-button";

interface FieldProps {
  label: string;
  value: string;
  /** Names the field for the copy button; without it the value is not copyable. */
  copyName?: string;
  /** What the copy button puts on the clipboard when it is not the shown value (an amount's digits). */
  copyValue?: string;
  emphasis?: boolean;
}

/**
 * Label and value side by side when the block is wide enough (24rem), else stacked: in the order
 * page's 21rem rail a side-by-side value got a few characters per line.
 */
function Field({ label, value, copyName, copyValue, emphasis = false }: FieldProps) {
  return (
    <div className="flex flex-col gap-0.5 @sm:flex-row @sm:items-center @sm:justify-between @sm:gap-2">
      <dt className="text-ink-secondary shrink-0">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1 @sm:text-right">
        <span
          className={
            emphasis
              ? "text-ink-primary font-mono font-semibold [overflow-wrap:anywhere] tabular-nums"
              : "text-ink-primary font-medium break-words"
          }
        >
          {value}
        </span>
        {copyName ? <CopyFieldButton value={copyValue ?? value} fieldName={copyName} /> : null}
      </dd>
    </div>
  );
}

/**
 * What happens after the transfer (SF-UX-37). The bank feed (SePay webhook) records a transfer whose
 * content names the installment within seconds of the money arriving, so it is automatic, not a
 * person matching the statement in office hours.
 */
export const AFTER_TRANSFER_TEXT = "Tự xác nhận khi tiền về.";

/** Said only where the page re-reads the installment by itself while money is due. */
export const LIVE_PAGE_TEXT = "Trang tự cập nhật.";

/** The one rule of the transfer (owner 04/12: notes of a few words). */
export const EXACT_REFERENCE_TEXT = "Ghi đúng nội dung chuyển khoản.";

/**
 * How to pay one installment by bank transfer (kltn-docs 15 §4.2 step 5): the VietQR the BE drew up
 * when it sends one (R5-9), the shop's account, what the installment still owes — the amount
 * copyable as digits for a bank app — and the transfer content (contract number + installment) the
 * bank feed matches the transfer against; then what happens next.
 */
export function TransferInstructionsBlock({
  transfer,
  live = false,
}: {
  transfer: InstallmentTransfer;
  /** The page re-reads the installment by itself (order page, payments page): it says so. */
  live?: boolean;
}) {
  const headingId = `transfer-${transfer.installmentId}`;
  return (
    <section
      aria-labelledby={headingId}
      className="border-border-default bg-bg-subtle @container min-w-0 space-y-3 rounded-[var(--r-md)] border p-3 text-left sm:p-4"
    >
      <h3 id={headingId} className="text-ink-primary text-sm font-semibold">
        Thông tin chuyển khoản
      </h3>
      {/* The QR sits left of the account details only when the block itself is wide enough (36rem: the
          QR plate plus readable details) - a container query, not the viewport: on a desktop the block
          also lives in the order page's 21rem rail and in a chat bubble, where the two columns overflowed.
          Narrower, they stack. */}
      <div
        className={
          transfer.vietQr
            ? "space-y-3 @xl:grid @xl:grid-cols-[auto_minmax(0,1fr)] @xl:items-start @xl:gap-4 @xl:space-y-0"
            : undefined
        }
      >
        {transfer.vietQr ? <VietQrCode payload={transfer.vietQr} /> : null}
        <dl className="space-y-1 text-sm">
          <Field label="Ngân hàng" value={transfer.bankName} />
          <Field
            label="Số tài khoản"
            value={transfer.accountNumber}
            copyName="số tài khoản"
            emphasis
          />
          <Field label="Chủ tài khoản" value={transfer.accountName} />
          <Field
            label="Nội dung chuyển khoản"
            value={transfer.reference}
            copyName="nội dung chuyển khoản"
            emphasis
          />
          <Field
            label="Số tiền cần chuyển"
            value={formatMoney(transfer.amountDue, transfer.currency)}
            copyName="số tiền"
            copyValue={String(Math.round(transfer.amountDue))}
            emphasis
          />
          {transfer.dueDate ? (
            <Field label="Hạn thanh toán" value={formatDate(transfer.dueDate)} />
          ) : null}
        </dl>
      </div>
      <p className="text-ink-tertiary text-xs">{EXACT_REFERENCE_TEXT}</p>
      <p className="text-ink-secondary text-xs">
        {live ? `${AFTER_TRANSFER_TEXT} ${LIVE_PAGE_TEXT}` : AFTER_TRANSFER_TEXT}
      </p>
    </section>
  );
}

/**
 * The transfer block of one of the customer's installments, read from the BE. The shop not having
 * set its account up (503) is told as such, with Sales as the way forward, not as a page error; an
 * installment paid meanwhile (409) says there is nothing left to transfer.
 */
export function InstallmentTransferSection({ installmentId }: { installmentId: string }) {
  const query = useMyInstallmentTransfer(installmentId);

  if (query.isPending) {
    return (
      <Skeleton role="status" aria-label="Đang tải" className="h-32 w-full rounded-[var(--r-md)]" />
    );
  }
  if (query.error) {
    const code = query.error instanceof ApiError ? query.error.code : undefined;
    if (code === TRANSFER_UNAVAILABLE_CODE) {
      return (
        <div role="status">
          <Alert tone="warning" title="Chưa có thông tin chuyển khoản.">
            Cửa hàng chưa cấu hình tài khoản nhận tiền, vui lòng liên hệ Sale để được hướng dẫn
            thanh toán.
          </Alert>
        </div>
      );
    }
    if (code === INSTALLMENT_NOT_PAYABLE_CODE) {
      return (
        <div role="status">
          <Alert tone="info" title="Đợt này không cần chuyển thêm tiền.">
            Đợt thanh toán đã được ghi nhận đủ hoặc đã huỷ. Tải lại trang để xem trạng thái mới
            nhất.
          </Alert>
        </div>
      );
    }
    return (
      <div className="space-y-2" role="alert">
        <Alert tone="warning" title="Không tải được thông tin chuyển khoản.">
          {describeApiError(query.error)}
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          onClick={() => void query.refetch()}
        >
          <RefreshCw aria-hidden className="mr-2 size-4" />
          Thử lại
        </Button>
      </div>
    );
  }
  // Both pages that open it (the order, "Thanh toán") re-read what is due while money is owed.
  return query.data ? <TransferInstructionsBlock transfer={query.data} live /> : null;
}
