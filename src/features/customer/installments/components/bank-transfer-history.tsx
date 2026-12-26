"use client";

import { parseAsInteger, useQueryState } from "nuqs";
import { useEffect, useState } from "react";

import { Notice } from "@/components/storefront/desk/notice";
import { ListPagination } from "@/components/storefront/list-pagination";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import {
  installmentName,
  installmentNumber,
  isFeeSeq,
  useMyBankTransfers,
  type CustomerTransfer,
} from "@/lib/installments";

import { INSTALLMENTS_PERMISSION } from "../permissions";
import { Fold } from "./fold";

const TITLE = "Lịch sử chuyển khoản";

/**
 * An installment as the list above names it: "Đợt 1 · Đặt cọc", and a fee by its name alone. The BE numbers fees from 21
 * on, and no contract lists an "Đợt 21".
 */
function called({
  installmentSeq: seq,
  installmentName: name,
}: Pick<CustomerTransfer, "installmentSeq" | "installmentName">): string {
  const known = installmentName(name ?? "");
  if (isFeeSeq(seq)) return known || "Khoản phí";
  return [seq == null ? "" : `Đợt ${installmentNumber(seq)}`, known].filter(Boolean).join(" · ");
}

/** What one transfer paid: one receipt may settle several installments, of several orders (15 BR-05). */
function Paid({ transfer }: { transfer: CustomerTransfer }) {
  const matches = transfer.matchedInstallments.length ? transfer.matchedInstallments : [transfer];
  return (
    <ul className="font-medium">
      {matches.map((match, index) => {
        const words = [called(match), match.orderNumber ? `Đơn ${match.orderNumber}` : null].filter(
          Boolean,
        );
        return words.length > 0 ? <li key={index}>{words.join(" · ")}</li> : null;
      })}
    </ul>
  );
}

function Transfer({ transfer }: { transfer: CustomerTransfer }) {
  const { transactionAt, amount, content, bankReference, receiptNumber } = transfer;
  return (
    <li className="border-border-default text-note grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-8 gap-y-0.5 border-t py-3 tabular-nums @[46rem]:grid-cols-[9.5rem_minmax(0,1fr)_auto]">
      <time dateTime={transactionAt} className="text-ink-secondary col-span-2 @[46rem]:col-span-1">
        {formatDateTime(transactionAt)}
      </time>
      <div className="min-w-0">
        <Paid transfer={transfer} />
        <p className="text-ink-secondary [overflow-wrap:anywhere]">
          {[content, bankReference].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="text-right">
        <p className="text-support font-semibold whitespace-nowrap">{formatMoney(amount, "VND")}</p>
        {receiptNumber ? (
          <p className="text-ink-secondary whitespace-nowrap">Phiếu thu {receiptNumber}</p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * K10: the transfers the bank feed recorded for the customer. A record to look something up in: folded, and there only
 * once it holds something.
 */
export function BankTransferHistory({ className }: { className?: string }) {
  const signedIn = useSignedIn();
  const permissions = useMyPermissions();
  const allowed = useHasPermission(INSTALLMENTS_PERMISSION) && !permissions.isPending;
  const [urlPage, setPage] = useQueryState("ckTrang", parseAsInteger.withDefault(1));
  const page = Math.max(1, urlPage);
  // An address that names a page of it asks to see it.
  const [open, setOpen] = useState(page > 1);
  const query = useMyBankTransfers({ page: page - 1, size: 10 }, signedIn === true && allowed);
  const { data } = query;

  useEffect(() => {
    const lastPage = data ? Math.max(1, data.totalPages) : page;
    if (urlPage < 1 || page > lastPage)
      void setPage(Math.min(page, lastPage), { history: "replace" });
  }, [data, page, urlPage, setPage]);

  if (!allowed || signedIn !== true) return null;
  // Not announced before it is known to hold something; between its pages the place is kept.
  if (query.isPending && !open) return null;
  if (data && data.items.length === 0) return null;
  if (!data && query.isError) {
    return (
      <div className={className}>
        <Notice
          urgent
          title="Chưa tải được lịch sử chuyển khoản."
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        >
          {describeApiError(query.error)}
        </Notice>
      </div>
    );
  }

  return (
    <Fold title={TITLE} count={data?.totalElements} open={open} onOpenChange={setOpen}>
      {data ? (
        <>
          <ul aria-label={TITLE}>
            {data.items.map((transfer) => (
              <Transfer key={transfer.id} transfer={transfer} />
            ))}
          </ul>
          <ListPagination
            label="Phân trang chuyển khoản"
            page={data.page + 1}
            totalPages={data.totalPages}
            hasPrevious={data.hasPrevious}
            hasNext={data.hasNext}
            busy={query.isFetching}
            onPageChange={(next) => void setPage(next)}
          />
        </>
      ) : (
        <div role="status" aria-label="Đang tải lịch sử chuyển khoản">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="border-border-default flex h-18 animate-pulse items-center border-t motion-reduce:animate-none"
            >
              <span className="bg-bg-muted h-5 w-2/3 rounded-[var(--r-sm)]" />
            </div>
          ))}
        </div>
      )}
    </Fold>
  );
}
