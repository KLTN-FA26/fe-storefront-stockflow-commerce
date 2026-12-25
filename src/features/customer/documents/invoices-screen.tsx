"use client";

import Link from "next/link";
import { parseAsInteger, useQueryState } from "nuqs";

import { cta } from "@/components/storefront/cta";
import { ListPagination } from "@/components/storefront/list-pagination";
import { PageNotice } from "@/components/storefront/page-notice";
import { STORE_ROUTES } from "@/constants";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { invoiceNumberText, type CustomerEInvoice } from "@/lib/einvoices";
import { useMyEInvoices } from "@/lib/einvoices/queries";

import { MoneyFrame } from "../installments/components/money-frame";
import { OrderGroup, OrderGroupsSkeleton } from "../shared/order-group";
import { InvoicePaper } from "./invoice-paper";
import { InvoiceRow } from "./invoice-row";

/** One order's invoices together, the order with the newest one first: a correction stands beside what it corrects. */
function byOrder(invoices: readonly CustomerEInvoice[]) {
  const groups = new Map<string, CustomerEInvoice[]>();
  for (const invoice of invoices) {
    const group = groups.get(invoice.orderId);
    if (group) group.push(invoice);
    else groups.set(invoice.orderId, [invoice]);
  }
  return [...groups];
}

function InvoiceList({ invoices }: { invoices: readonly CustomerEInvoice[] }) {
  const numbers = new Map(invoices.map((invoice) => [invoice.id, invoiceNumberText(invoice)]));
  return (
    <ul aria-label="Hóa đơn của Quý khách" className="space-y-10">
      {byOrder(invoices).map(([orderId, group]) => {
        const orderHref = `${STORE_ROUTES.account.orders.detail(orderId)}?tab=invoices`;
        return (
          <li key={orderId}>
            <OrderGroup
              id={`invoices-of-${orderId}`}
              orderId={orderId}
              orderNumber={group[0]?.orderNumber ?? orderId}
              href={orderHref}
            >
              <ul>
                {group.map((invoice) => (
                  <InvoiceRow
                    key={invoice.id}
                    invoice={invoice}
                    orderHref={orderHref}
                    numberOf={(id) => numbers.get(id)}
                  />
                ))}
              </ul>
            </OrderGroup>
          </li>
        );
      })}
    </ul>
  );
}

/** The other side of "Thanh toán": every e-invoice issued to the customer, order by order, with its two files. */
export function InvoicesScreen() {
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const permissions = useMyPermissions();
  const holds = useHasPermission("einvoices:READ");
  const query = useMyEInvoices(Math.max(0, page - 1), holds && !permissions.isPending);
  const { data } = query;

  if (!permissions.isPending && !holds) {
    return (
      <MoneyFrame>
        <PageNotice
          title="Tài khoản này chưa xem được hóa đơn"
          action={
            <Link href={STORE_ROUTES.chat.new} className={cta()}>
              Nhắn cho chúng tôi để mở quyền xem
            </Link>
          }
        />
      </MoneyFrame>
    );
  }
  return (
    <MoneyFrame aside={<InvoicePaper />}>
      <div className="@container">
        {data ? (
          <>
            {data.items.length > 0 ? (
              <InvoiceList invoices={data.items} />
            ) : (
              <PageNotice
                title="Chưa có hóa đơn"
                action={
                  <Link href={STORE_ROUTES.account.orders.list} className={cta()}>
                    Xem đơn hàng
                  </Link>
                }
              >
                Hóa đơn đầu tiên có sau khi một đơn hàng của Quý khách được giao thành công.
              </PageNotice>
            )}
            <ListPagination
              label="Phân trang hóa đơn"
              page={data.page + 1}
              totalPages={data.totalPages}
              hasPrevious={data.hasPrevious}
              hasNext={data.hasNext}
              busy={query.isFetching}
              onPageChange={(next) => void setPage(next)}
            />
          </>
        ) : query.isError ? (
          <PageNotice
            title="Chưa tải được hóa đơn"
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          >
            {describeApiError(query.error)}
          </PageNotice>
        ) : (
          <OrderGroupsSkeleton label="Đang tải hóa đơn" />
        )}
      </div>
    </MoneyFrame>
  );
}
