import { QRCodeSVG } from "qrcode.react";

import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { CopyFieldButton } from "./copy-field-button";

import type { InstallmentTransfer } from "@/lib/installments";
import type { ReactNode } from "react";

/** The paper a transfer is written on. Its head stands while the lines are read, so nothing moves under a hand. */
export function TransferPaper({
  id,
  level: Heading = "h3",
  picture,
  about,
  children,
}: {
  id: string;
  level?: "h2" | "h3" | undefined;
  /** The goods it pays for and which installment, where the slip lies away from its row. */
  picture?: ReactNode;
  about?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      data-sheet=""
      // The primitives' buttons take their inks where this mark stands: here the paper's, not the page's.
      data-desk=""
      className="bg-bg-surface text-ink-primary text-note @container min-w-0 px-6 py-5 text-left shadow-[var(--sh-leaf)]"
    >
      <div className="flex items-center gap-4">
        {picture}
        <div className="min-w-0">
          <Heading id={id} className="text-sub font-semibold">
            Phiếu chuyển khoản
          </Heading>
          {about}
        </div>
      </div>
      {children}
    </section>
  );
}

/**
 * The code beside what it says, and under them the lines a bank app asks for. Measured by the paper itself, not by the
 * window: the same slip lies in a wide column, beside a list and in a chat bubble, where one thing stands on another. A
 * place short of height may set `--code` and `--line` closer.
 */
const slipGrid =
  "mt-5 grid gap-x-6 gap-y-4 @[24rem]:grid-cols-[var(--code,11.5rem)_minmax(0,1fr)] @[40rem]:grid-cols-[15rem_minmax(0,1fr)] @[40rem]:gap-x-8";
const codePlace = "@[40rem]:row-span-2";
const linesPlace = "@[24rem]:col-span-2 @[40rem]:col-span-1 @[40rem]:col-start-2";

/** One line of the slip: what it is called and, right beside it, what to write, with its copy button. */
function Line({ label, value, copyName }: { label: string; value: string; copyName?: string }) {
  return (
    <div className="border-border-default grid min-h-[var(--line,2.75rem)] grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-x-2.5 border-b">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="flex min-w-0 items-center">
        <span className="py-1.5 font-semibold [overflow-wrap:anywhere] tabular-nums">{value}</span>
        {copyName ? (
          <span className="-my-1.5 flex">
            <CopyFieldButton value={value} fieldName={copyName} />
          </span>
        ) : null}
      </dd>
    </div>
  );
}

/** The bank's code as printed on the paper: the paper is the light ground a scanner needs, in both themes. */
function TransferCode({ payload }: { payload: string }) {
  return (
    <figure className={cn("max-w-[15rem]", codePlace)}>
      <QRCodeSVG
        value={payload}
        level="M"
        marginSize={0}
        bgColor="transparent"
        fgColor="currentColor"
        title="Mã VietQR chuyển khoản"
        role="img"
        aria-label="Mã VietQR chuyển khoản"
        className="h-auto w-full"
      />
      <figcaption className="text-ink-secondary mt-1.5">Quét để chuyển khoản</figcaption>
    </figure>
  );
}

/**
 * How to pay one installment by bank transfer (kltn-docs 15 §4.2 step 5): the VietQR the BE drew up when it sends one
 * (R5-9), what the installment still owes, the account, and the content (contract number and installment) the bank feed
 * matches the transfer by; then what happens next. Every page it lies on re-reads what is due by itself, and says so.
 */
export function TransferLines({ transfer }: { transfer: InstallmentTransfer }) {
  return (
    <>
      <div className={slipGrid}>
        {transfer.vietQr ? <TransferCode payload={transfer.vietQr} /> : null}
        {/* On a phone the amount comes first, then the code. */}
        <dl className={cn("self-center @max-[24rem]:order-first", !transfer.vietQr && linesPlace)}>
          <dt className="text-ink-secondary">Số tiền</dt>
          <dd className="-mt-1 flex items-center">
            <span className="text-sub @[40rem]:text-section font-semibold whitespace-nowrap tabular-nums">
              {formatMoney(transfer.amountDue, transfer.currency)}
            </span>
            {/* Digits alone: what a bank app's field takes. */}
            <CopyFieldButton value={String(Math.round(transfer.amountDue))} fieldName="số tiền" />
          </dd>
          {transfer.dueDate ? (
            <>
              <dt className="text-ink-secondary mt-1">Hạn thanh toán</dt>
              <dd className="font-semibold tabular-nums">{formatDate(transfer.dueDate)}</dd>
            </>
          ) : null}
        </dl>
        <dl className={cn("border-border-default border-t", linesPlace)}>
          <Line label="Ngân hàng" value={transfer.bankName} />
          <Line label="Số tài khoản" value={transfer.accountNumber} copyName="số tài khoản" />
          <Line label="Chủ tài khoản" value={transfer.accountName} />
          <Line label="Nội dung" value={transfer.reference} copyName="nội dung chuyển khoản" />
        </dl>
      </div>
      <p className="text-ink-secondary mt-3 max-w-[38em] text-pretty">
        Giữ nguyên nội dung để tiền vào đúng đợt này. Tiền về vài giây là trang này tự ghi nhận.
      </p>
    </>
  );
}

/** Where the code and the lines will stand. */
export function TransferSkeleton() {
  const bar = "bg-bg-muted block rounded-[var(--r-sm)]";
  return (
    <div
      role="status"
      aria-label="Đang tải phiếu chuyển khoản"
      className={cn(slipGrid, "animate-pulse motion-reduce:animate-none")}
    >
      <span className={cn("block max-w-[15rem]", codePlace)}>
        <span className={cn(bar, "aspect-square w-full")} />
        <span className="mt-1.5 flex h-6 items-center">
          <span className={cn(bar, "h-4 w-4/5")} />
        </span>
      </span>
      <span className="space-y-2 self-center">
        <span className={cn(bar, "h-4 w-16")} />
        <span className={cn(bar, "h-7 w-36")} />
      </span>
      <span className={linesPlace}>
        {[0, 1, 2, 3].map((line) => (
          <span key={line} className="border-border-default flex h-11 items-center border-b">
            <span className={cn(bar, "h-4 w-3/5")} />
          </span>
        ))}
      </span>
      <span className={cn(bar, "h-11", linesPlace)} />
    </div>
  );
}
