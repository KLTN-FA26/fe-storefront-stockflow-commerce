"use client";
import { useState } from "react";
import Link from "next/link";
import { parseAsInteger, useQueryState } from "nuqs";
import { EmptyState, PageHeader, Skeleton } from "@/components/shared";
import { SurfaceCard } from "@/components/storefront/layout";
import { ListPagination } from "@/components/storefront/list-pagination";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useMyEInvoices } from "@/lib/einvoices/queries";
import {
  getMyEInvoiceFile,
  invoiceNumberText,
  invoiceStatusMeta,
  type CustomerEInvoice,
  type EInvoiceFileKind,
} from "@/lib/einvoices";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

function InvoiceDownloads({ invoice }: { invoice: CustomerEInvoice }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const download = async (kind: EInvoiceFileKind) => {
    setBusy(true);
    setError(false);
    try {
      const file = await getMyEInvoiceFile(invoice.id, kind);
      window.open(file.url, "_blank", "noopener,noreferrer");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      {(["PDF", "XML"] as const).map((kind) => (
        <Button
          key={kind}
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          disabled={busy}
          aria-label={`Tải ${kind} hóa đơn ${invoiceNumberText(invoice)}`}
          onClick={() => void download(kind)}
        >
          {kind}
        </Button>
      ))}
      {error ? <p role="alert">Không tải được</p> : null}
    </div>
  );
}

export function InvoicesScreen() {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const permissions = useMyPermissions();
  const allowed = useHasPermission("einvoices:READ") && !permissions.isPending;
  const query = useMyEInvoices(Math.max(0, page - 1), allowed);
  return (
    <>
      <PageHeader title="Hóa đơn" titleHidden />
      <div className="space-y-4">
        {permissions.isPending ? (
          <Skeleton
            role="status"
            aria-label="Đang tải"
            className="h-40 w-full rounded-[var(--r-lg)]"
          />
        ) : !allowed ? (
          <EmptyState title="Chưa có quyền xem" />
        ) : query.isPending ? (
          <Skeleton
            role="status"
            aria-label="Đang tải"
            className="h-40 w-full rounded-[var(--r-lg)]"
          />
        ) : query.isError ? (
          <div role="alert">
            Không tải được{" "}
            <Button
              variant="outline"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={() => void query.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : (
          <>
            {!query.data.items.length ? (
              <EmptyState title="Chưa có hóa đơn" />
            ) : (
              <ul aria-label="Hóa đơn của tôi" className="space-y-3">
                {query.data.items.map((invoice) => (
                  <li key={invoice.id}>
                    <SurfaceCard className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem_auto]">
                      <div className="min-w-0 space-y-2">
                        <p className="font-mono font-semibold">{invoiceNumberText(invoice)}</p>
                        <Link
                          className="text-accent text-sm hover:underline"
                          href={`${STORE_ROUTES.account.orders.detail(invoice.orderId)}?tab=invoices`}
                        >
                          Đơn{" "}
                          <span className="font-mono">
                            {invoice.orderNumber ?? invoice.orderId}
                          </span>
                        </Link>
                        <p className="text-ink-secondary text-sm">
                          {formatDate(invoice.issueDate)}
                        </p>
                      </div>
                      <span className="font-semibold tabular-nums sm:text-right">
                        {formatMoney(invoice.grandTotal)}
                      </span>
                      <span className="sm:justify-self-center">
                        <ToneBadge {...invoiceStatusMeta(invoice)} />
                      </span>
                      <InvoiceDownloads invoice={invoice} />
                    </SurfaceCard>
                  </li>
                ))}
              </ul>
            )}
            <ListPagination
              label="Phân trang hóa đơn"
              page={query.data.page + 1}
              totalPages={query.data.totalPages}
              hasPrevious={query.data.hasPrevious}
              hasNext={query.data.hasNext}
              busy={query.isFetching}
              onPageChange={(next) => void setPage(next)}
            />
          </>
        )}
      </div>
    </>
  );
}
