"use client";

import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";

import { cta } from "@/components/storefront/cta";
import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";
import { STORE_ROUTES } from "@/constants";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { useMyEInvoices } from "@/lib/einvoices/queries";
import { formatNumber } from "@/lib/format/number";
import { useMyInstallment } from "@/lib/installments";
import { beId } from "@/lib/validation/primitives";

import { paymentFilterParser } from "../filters";
import { useLivePayments } from "../live";
import { useMyPayments } from "../queries";
import { BankTransferHistory } from "./bank-transfer-history";
import { CustomerCreditsCard } from "./customer-credits-card";
import { MoneyFrame } from "./money-frame";
import { NoPaymentsYet } from "./no-payments-yet";
import { PaymentsBoard, moneyBlock } from "./payments-board";
import { PaymentsListSkeleton, SlipSkeleton } from "./payments-skeleton";

/**
 * "Thanh toán" (SF-UX-39): what is due on every contract of the customer's, the most pressing first, and the slip to pay
 * it with beside it, so paying takes no step through the order. Read only for an account holding
 * `payment-installments:READ`; the BE re-checks.
 */
export function PaymentsScreen() {
  const signedIn = useSignedIn();
  const permissions = useMyPermissions();
  const { query, allowed, denied } = useMyPayments();
  const [filter] = useQueryState("loc", paymentFilterParser);
  const [targetId] = useQueryState("installment", parseAsString);
  const loaded = query.data?.items;
  const known = beId().safeParse(targetId).success;
  const listed = loaded?.some((row) => row.installmentId === targetId) ?? false;
  // A link may name an installment past the page that was read: it is asked for alone.
  const target = useMyInstallment(targetId ?? "", allowed && !!loaded && known && !listed);
  const invoicesAllowed = useHasPermission("einvoices:READ") && !permissions.isPending;
  const invoices = useMyEInvoices(0, signedIn === true && invoicesAllowed);
  // A transfer is recorded by the bank feed in seconds: while money is due the page asks again.
  useLivePayments(loaded);

  if (denied) {
    return (
      <MoneyFrame>
        <PageNotice
          title="Tài khoản này chưa xem được lịch thanh toán"
          action={
            <Link href={STORE_ROUTES.chat.new} className={cta()}>
              Nhắn cho chúng tôi để mở quyền xem
            </Link>
          }
        />
        <CustomerCreditsCard className="mt-12" />
      </MoneyFrame>
    );
  }
  if (!loaded && query.isError) {
    return (
      <MoneyFrame>
        <PageNotice
          title="Chưa tải được các đợt thanh toán"
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        >
          {describeApiError(query.error)}
        </PageNotice>
      </MoneyFrame>
    );
  }
  if (!loaded || (known && !listed && target.isPending)) {
    // The frame itself, not a component round it: a frame mounted anew asks for its figure again, and a page going
    // between "failed" and "loading" would never stop asking.
    return (
      <MoneyFrame aside={<SlipSkeleton />}>
        <PaymentsListSkeleton />
      </MoneyFrame>
    );
  }

  const installments = target.data && !listed ? [...loaded, target.data] : loaded;
  if (installments.length === 0 && !target.isError) {
    return (
      <MoneyFrame>
        <NoPaymentsYet />
        <CustomerCreditsCard className="mt-12" />
      </MoneyFrame>
    );
  }
  const total = query.data?.totalElements ?? installments.length;
  return (
    // Opened again for another installment (a notice followed from this very page), the slip starts at that one.
    <PaymentsBoard
      key={targetId ?? ""}
      installments={installments}
      filter={filter}
      targetId={targetId}
      invoiceOrders={new Set(invoices.data?.items.map((invoice) => invoice.orderId))}
    >
      {target.isError ? (
        <Notice urgent title="Không tìm thấy đợt thanh toán trong liên kết." className="my-6" />
      ) : null}
      {total > installments.length ? (
        <p className="text-note text-ink-secondary pb-6 tabular-nums">
          Đang xem {formatNumber(installments.length)} trong {formatNumber(total)} đợt.
        </p>
      ) : null}
      <BankTransferHistory className={moneyBlock} />
      <CustomerCreditsCard className={moneyBlock} />
    </PaymentsBoard>
  );
}
