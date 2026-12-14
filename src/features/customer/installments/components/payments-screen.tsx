"use client";

import { RefreshCw } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";

import { Alert, PageHeader, Skeleton } from "@/components/shared";
import { FilterPill } from "@/components/storefront/filter-pill";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { useMyInstallment, useMyInstallments, type Installment } from "@/lib/installments";
import { beId } from "@/lib/validation/primitives";
import { useMyEInvoices } from "@/lib/einvoices/queries";
import { MoneyFigures } from "@/components/storefront/money-figures";

import {
  PAYMENT_FILTERS,
  PAYMENT_FILTER_LABEL,
  paymentFilterParser,
  paymentRows,
  paymentsTotals,
  type PaymentFilter,
} from "../filters";
import { useLivePayments } from "../live";
import { CustomerCreditsCard } from "./customer-credits-card";
import { DebtReconciliationCard } from "./debt-reconciliation-card";
import { BankTransferHistory } from "./bank-transfer-history";
import { INSTALLMENTS_PERMISSION } from "./my-installments";
import { InstallmentGroups } from "./installment-groups";

/** The BE pages at most 200: one read covers a customer's installments, sorted and filtered here. */
const PAGE_SIZE = 200;

const EMPTY: Record<PaymentFilter, string> = {
  "can-tra": "Không có đợt",
  "qua-han": "Không có đợt",
  "chua-den-han": "Không có đợt",
  "da-tra": "Không có đợt",
  "tat-ca": "Không có đợt",
};

const dots = (count: number) => (count > 0 ? `${formatNumber(count)} đợt` : "Không có đợt nào");

/** What is due now and what is overdue, at the top of the page (WF-02 UI/UX 27/11, sf-09). */
function PaymentsSummary({ installments }: { installments: readonly Installment[] }) {
  const totals = paymentsTotals(installments);
  const currency = installments[0]?.currency;
  return (
    <MoneyFigures
      label="Tổng cần thanh toán"
      figures={[
        {
          label: "Cần thanh toán ngay",
          value: formatMoney(totals.dueNow.amount, currency),
          note: dots(totals.dueNow.count),
        },
        {
          label: "Quá hạn",
          value: formatMoney(totals.overdue.amount, currency),
          note: dots(totals.overdue.count),
          alert: totals.overdue.amount > 0,
        },
      ]}
    />
  );
}

/**
 * "Thanh toán" (SF-UX-39): every installment of the customer's contracts, overdue and due first, a
 * "Quá hạn" filter, and each owing one's transfer details in place — paying no longer takes three
 * steps through the account page and the order. Read only for an account holding
 * `payment-installments:READ`; the BE re-checks.
 */
export function PaymentsScreen() {
  const signedIn = useSignedIn();
  const permissions = useMyPermissions();
  const allowed = useHasPermission(INSTALLMENTS_PERMISSION) && !permissions.isPending;
  const [filter, setFilter] = useQueryState("loc", paymentFilterParser);
  const [targetId] = useQueryState("installment", parseAsString);
  const query = useMyInstallments({ page: 0, size: PAGE_SIZE }, signedIn === true && allowed);
  const target = useMyInstallment(
    targetId ?? "",
    allowed &&
      !!query.data &&
      beId().safeParse(targetId).success &&
      !query.data.items.some((row) => row.installmentId === targetId),
  );
  const invoicesAllowed = useHasPermission("einvoices:READ") && !permissions.isPending;
  const invoices = useMyEInvoices(0, signedIn === true && invoicesAllowed);
  const loaded = query.data?.items ?? [];
  const all =
    target.data && !loaded.some((row) => row.installmentId === target.data.installmentId)
      ? [...loaded, target.data]
      : loaded;
  const filtered = paymentRows(all, filter);
  const linked = all.find((row) => row.installmentId === targetId);
  const rows =
    linked && !filtered.some((row) => row.installmentId === targetId)
      ? paymentRows([...filtered, linked], "tat-ca")
      : filtered;
  const count = (option: PaymentFilter) => paymentRows(all, option).length;
  // A transfer is recorded by the bank feed in seconds: while money is due the page asks again.
  useLivePayments(query.data?.items);

  return (
    <>
      <PageHeader titleHidden title="Thanh toán" subtitle="Theo hợp đồng" />
      <div className="space-y-4">
        {!permissions.isPending && !allowed ? (
          <Alert tone="info" title="Tài khoản chưa xem được lịch thanh toán.">
            Chat với Sale
          </Alert>
        ) : (
          <>
            {query.data ? <PaymentsSummary installments={all} /> : null}
            <div role="group" aria-label="Lọc đợt thanh toán" className="flex flex-wrap gap-2">
              {PAYMENT_FILTERS.map((option) => (
                <FilterPill
                  key={option}
                  active={filter === option}
                  aria-pressed={filter === option}
                  onClick={() => void setFilter(option === "can-tra" ? null : option)}
                >
                  {query.data && option !== "tat-ca"
                    ? `${PAYMENT_FILTER_LABEL[option]} (${formatNumber(count(option))})`
                    : PAYMENT_FILTER_LABEL[option]}
                </FilterPill>
              ))}
            </div>
            {query.isPending ? (
              <Skeleton
                role="status"
                aria-label="Đang tải"
                className="h-40 w-full rounded-[var(--r-lg)]"
              />
            ) : query.error && !query.data ? (
              <div className="space-y-3" role="alert">
                <Alert tone="warning" title="Không tải được các đợt thanh toán.">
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
            ) : rows.length === 0 ? (
              <p className="text-ink-secondary text-sm">{EMPTY[filter]}</p>
            ) : (
              <InstallmentGroups
                rows={rows}
                targetId={targetId}
                invoiceOrders={new Set(invoices.data?.items.map((invoice) => invoice.orderId))}
              />
            )}
            {target.isError ? <p role="alert">Không tìm thấy đợt</p> : null}
            {query.data && query.data.totalElements > all.length ? (
              <p className="text-ink-secondary text-xs">
                {formatNumber(all.length)}/{formatNumber(query.data.totalElements)} đợt
              </p>
            ) : null}
            {allowed ? <BankTransferHistory /> : null}
            <CustomerCreditsCard />
            {allowed ? <DebtReconciliationCard /> : null}
          </>
        )}
      </div>
    </>
  );
}
