"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { Button } from "@/components/ui/button";
import { describeApiError, hasErrorCode } from "@/lib/api/describe-error";
import {
  INSTALLMENT_NOT_PAYABLE_CODE,
  TRANSFER_UNAVAILABLE_CODE,
  useMyInstallmentTransfer,
} from "@/lib/installments";

import { TransferLines, TransferPaper, TransferSkeleton } from "./transfer-paper";

import type { ComponentProps, ReactNode } from "react";

/** What stands on the slip when there is nothing to transfer to, or nothing to transfer. */
function SlipNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-4 max-w-[38em] space-y-3">
      <p className="text-support font-semibold">{title}</p>
      {children}
    </div>
  );
}

function SlipError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  if (hasErrorCode(error, TRANSFER_UNAVAILABLE_CODE)) {
    return (
      <div role="status">
        <SlipNotice title="Chưa có thông tin chuyển khoản.">
          <p className="text-ink-secondary">
            Tài khoản nhận tiền chưa được khai báo trên trang này. Quý khách nhắn cho chúng tôi để
            được hướng dẫn thanh toán.
          </p>
          <Link href={STORE_ROUTES.chat.new} className={cta({ look: "outline" })}>
            Nhắn cho chúng tôi
          </Link>
        </SlipNotice>
      </div>
    );
  }
  if (hasErrorCode(error, INSTALLMENT_NOT_PAYABLE_CODE)) {
    return (
      <div role="status">
        <SlipNotice title="Đợt này không cần chuyển thêm tiền.">
          <p className="text-ink-secondary">Đợt đã được ghi nhận đủ hoặc đã hủy.</p>
        </SlipNotice>
      </div>
    );
  }
  return (
    <div role="alert">
      <SlipNotice title="Chưa tải được phiếu chuyển khoản.">
        <p className="text-ink-secondary">{describeApiError(error)}</p>
        <Button type="button" variant="outline" disabled={retrying} onClick={onRetry}>
          {retrying ? "Đang tải lại…" : "Thử lại"}
        </Button>
      </SlipNotice>
    </div>
  );
}

/**
 * The transfer slip of one of the customer's installments, read from the BE. The shop not having set its account up
 * (503) is told as such, with whom to ask, not as a page error; an installment paid meanwhile (409) says there is
 * nothing left to transfer. Lines already read stay when asking again fails.
 */
export function InstallmentTransferSection({
  installmentId,
  received,
  children,
  ...paper
}: {
  installmentId: string;
  /** What came for it already and is still looked into, and where to ask about it. */
  received?: { amount: string; askHref: string } | undefined;
  /** What the place adds at the foot of the paper. */
  children?: ReactNode;
} & Pick<ComponentProps<typeof TransferPaper>, "level" | "picture" | "about">) {
  const { data, error, isPending, isFetching, refetch } = useMyInstallmentTransfer(installmentId);
  const settled = hasErrorCode(error, INSTALLMENT_NOT_PAYABLE_CODE);
  return (
    <TransferPaper id={`transfer-${installmentId}`} {...paper}>
      {isPending ? (
        <TransferSkeleton />
      ) : data && !settled ? (
        <>
          {received ? (
            <p className="mt-4 max-w-[38em] text-pretty tabular-nums">
              Số tiền dưới đây chưa trừ {received.amount} đã nhận, chúng tôi đang kiểm khoản này.{" "}
              <Link
                href={received.askHref}
                className="font-semibold whitespace-nowrap underline underline-offset-4"
              >
                Nhắn về khoản này
              </Link>
            </p>
          ) : null}
          <TransferLines transfer={data} />
        </>
      ) : (
        <SlipError error={error} retrying={isFetching} onRetry={() => void refetch()} />
      )}
      {children}
    </TransferPaper>
  );
}
