"use client";

import Link from "next/link";

import { Notice } from "@/components/storefront/desk/notice";
import { STORE_ROUTES } from "@/constants";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";
import {
  customerCreditStatusMeta,
  useMyCredits,
  useMyCreditTotals,
  type CustomerCredit,
} from "@/lib/customer-credits";
import { formatMoney } from "@/lib/format/money";
import { knownPayableSourceText } from "@/lib/refunds";

import { quietLink, textLink } from "../../shared/links";

export const CREDITS_PERMISSION = "payment-refunds:READ";
/** The BE pages at most 200: one read covers a customer's credits. */
const PAGE = { page: 0, size: 200 } as const;

/** One credit: where it came from (GT-44; a general source is left out), how it stands and what is left of it. */
function Credit({ credit }: { credit: CustomerCredit }) {
  const money = (amount: number) => formatMoney(amount, credit.currency);
  const source = knownPayableSourceText(credit);
  // Nothing left of it: the row keeps the whole sum it was, under the word for what became of it.
  const spent = credit.remaining <= 0;
  return (
    <li className="border-border-default col-span-full grid grid-cols-subgrid items-start gap-y-1 border-t py-3">
      <div className="min-w-0">
        {source ? <p className="text-support font-semibold">{source}</p> : null}
        <p className="text-ink-secondary flex flex-wrap gap-x-4">
          <Link
            href={STORE_ROUTES.account.orders.detail(credit.sourceOrderId)}
            className={quietLink}
          >
            Từ đơn {credit.sourceOrderNumber ?? ""}
          </Link>
          <span>{credit.code}</span>
        </p>
      </div>
      <p
        className={cn("order-1 @[46rem]:order-none", spent ? "text-ink-secondary" : "font-medium")}
      >
        {customerCreditStatusMeta(credit.status).label}
      </p>
      <div className="text-right whitespace-nowrap">
        <p className={cn("text-support font-semibold", spent && "text-ink-secondary")}>
          {money(spent ? credit.amount : credit.remaining)}
        </p>
        {credit.usedAmount > 0 && !spent ? (
          <p className="text-ink-secondary">
            Đã dùng {money(credit.usedAmount)} trong {money(credit.amount)}
          </p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * "Khoản trừ" (P8 — 15 §5.6, BR-36; TT-12, TT-15): what the customer kept instead of a refund, and what is left of
 * it for the installments of their other orders. Kế toán applies it (an offset receipt); a change of mind goes
 * through Sales. Not taken off the debt or the credit limit (TT-12). Hidden while the customer has none.
 */
export function CustomerCreditsCard({ className }: { className?: string }) {
  const permissions = useMyPermissions();
  const allowed = useHasPermission(CREDITS_PERMISSION) && !permissions.isPending;
  const totals = useMyCreditTotals(allowed);
  const list = useMyCredits(PAGE, allowed);
  if (!allowed) return null;
  if ((totals.isError && !totals.data) || (list.isError && !list.data)) {
    return (
      <section className={className} aria-label="Khoản trừ">
        <Notice
          urgent
          title="Chưa tải được các khoản trừ."
          retrying={totals.isFetching || list.isFetching}
          onRetry={() => {
            void totals.refetch();
            void list.refetch();
          }}
        >
          {describeApiError(totals.error ?? list.error)}
        </Notice>
      </section>
    );
  }
  const credits = list.data?.items ?? [];
  if (!totals.data || credits.length === 0) return null;
  return (
    <section className={className} aria-labelledby="customer-credits-heading">
      <div className="@container">
        <h2 id="customer-credits-heading" className="text-sub font-semibold">
          Khoản trừ
        </h2>
        <dl className="text-support mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <dt>Còn lại</dt>
          <dd className="font-semibold">
            {formatMoney(totals.data.remaining, totals.data.currency)}
          </dd>
        </dl>
        <p className="text-note text-ink-secondary mt-1 max-w-[44em] text-pretty">
          Số tiền Quý khách chọn giữ lại thay vì nhận hoàn. Chúng tôi trừ vào đợt thanh toán của đơn
          khác, không hết hạn. Muốn đổi lại thành hoàn tiền, Quý khách{" "}
          <Link href={STORE_ROUTES.chat.new} className={textLink}>
            nhắn cho chúng tôi
          </Link>
          .
        </p>
        <ul
          aria-label="Các khoản trừ"
          className="text-note mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-10 tabular-nums @[46rem]:grid-cols-[minmax(0,1fr)_auto_auto]"
        >
          {credits.map((credit) => (
            <Credit key={credit.creditId} credit={credit} />
          ))}
        </ul>
      </div>
    </section>
  );
}
