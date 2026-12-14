"use client";

import { useEffect } from "react";
import { parseAsInteger, useQueryState } from "nuqs";

import { Skeleton } from "@/components/shared";
import { ListPagination } from "@/components/storefront/list-pagination";
import { StatusBadge } from "@/components/storefront/status-badge";
import { Button } from "@/components/ui/button";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { installmentNumber, useMyBankTransfers, type CustomerTransfer } from "@/lib/installments";

import { INSTALLMENTS_PERMISSION } from "./my-installments";

function MatchLabels({ transfer }: { transfer: CustomerTransfer }) {
  const matches = transfer.matchedInstallments.length ? transfer.matchedInstallments : [transfer];
  return (
    <ul className="space-y-1">
      {matches.map((match, index) => (
        <li key={index} title={match.installmentName ?? undefined}>
          {[
            match.installmentSeq != null ? `Đợt ${installmentNumber(match.installmentSeq)}` : null,
            match.contractNumber,
            match.orderNumber,
          ]
            .filter(Boolean)
            .join(" · ") || "—"}
        </li>
      ))}
    </ul>
  );
}

/** K10: read-only evidence belonging to the signed-in customer, optionally scoped to an order/step. */
export function BankTransferHistory({
  orderId,
  installmentId,
}: {
  orderId?: string;
  installmentId?: string;
}) {
  const signedIn = useSignedIn();
  const permissions = useMyPermissions();
  const allowed = useHasPermission(INSTALLMENTS_PERMISSION) && !permissions.isPending;
  const [urlPage, setPage] = useQueryState(
    installmentId ? `ckTrang-${installmentId}` : "ckTrang",
    parseAsInteger.withDefault(1),
  );
  const page = Math.max(1, urlPage);
  const query = useMyBankTransfers(
    {
      page: page - 1,
      size: orderId || installmentId ? 5 : 10,
      ...(orderId ? { orderId } : {}),
      ...(installmentId ? { installmentId } : {}),
    },
    signedIn === true && allowed,
  );
  const { data } = query;

  useEffect(() => {
    const lastPage = data ? Math.max(1, data.totalPages) : page;
    if (urlPage < 1 || page > lastPage)
      void setPage(Math.min(page, lastPage), { history: "replace" });
  }, [data, page, urlPage, setPage]);

  if (!allowed || signedIn !== true) return null;

  return (
    <section
      aria-label="Lịch sử chuyển khoản"
      className="border-border-default hidden space-y-3 border-t pt-4 lg:block"
    >
      <h3 className="text-ink-primary text-base font-semibold">Lịch sử chuyển khoản</h3>
      {query.isPending ? (
        <Skeleton role="status" aria-label="Đang tải" className="h-20 w-full" />
      ) : query.isError && !data ? (
        <div className="flex items-center gap-3">
          <p role="alert" className="text-ink-secondary text-sm">
            Chưa tải được
          </p>
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : data?.items.length === 0 ? (
        <p className="text-ink-secondary text-sm">Chưa có</p>
      ) : data ? (
        <>
          <div className="overflow-x-auto">
            <table className="text-ink-primary w-full text-left text-sm">
              <caption className="sr-only">Lịch sử chuyển khoản</caption>
              <thead className="text-ink-secondary bg-bg-subtle border-border-default border-b text-xs">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Ngày giờ
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Số tiền
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Nội dung
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Mã GD ngân hàng
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Ghi vào
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border-default divide-y">
                {data.items.map((transfer) => (
                  <tr key={transfer.id}>
                    <td className="px-3 py-3 tabular-nums">
                      <time dateTime={transfer.transactionAt}>
                        {formatDateTime(transfer.transactionAt)}
                      </time>
                    </td>
                    <td className="px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                      {formatMoney(transfer.amount, "VND")}
                    </td>
                    <td
                      className="max-w-48 truncate px-3 py-3"
                      title={transfer.content || undefined}
                    >
                      {transfer.content || "—"}
                    </td>
                    <td className="max-w-40 px-3 py-3 font-mono text-xs break-words">
                      {transfer.bankReference || "—"}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <MatchLabels transfer={transfer} />
                    </td>
                    <td className="space-y-1 px-3 py-3 whitespace-nowrap">
                      <StatusBadge domain="customerTransfer" status={transfer.status} />
                      {transfer.status === "RECORDED" && transfer.receiptNumber ? (
                        <p
                          className="text-ink-secondary font-mono text-xs"
                          aria-label="Số phiếu thu"
                        >
                          {transfer.receiptNumber}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
      ) : null}
    </section>
  );
}
