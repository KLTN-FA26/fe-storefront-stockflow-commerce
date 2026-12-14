"use client";

import Link from "next/link";

import { Alert } from "@/components/shared";
import { MoneyFigures } from "@/components/storefront/money-figures";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import {
  customerCreditStatusMeta,
  useMyCredits,
  useMyCreditTotals,
  type CustomerCredit,
} from "@/lib/customer-credits";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { knownPayableSourceText } from "@/lib/refunds";

/** Vì sao có khoản trừ (bớt, chấm dứt sau giao không thành công, phí giao lại được huỷ — GT-44); nguồn chung thì ẩn. */
function CreditSource({ credit }: { credit: CustomerCredit }) {
  const text = knownPayableSourceText(credit);
  return text ? <p className="text-ink-tertiary text-xs">{text}</p> : null;
}

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";
export const CREDITS_PERMISSION = "payment-refunds:READ";
/** The BE pages at most 200: one read covers a customer's credits. */
const PAGE = { page: 0, size: 200 } as const;

/**
 * "Khoản trừ" (P8 — 15 §5.6, BR-36; TT-12, TT-15): what the customer kept instead of a refund, and what is left of
 * it for the installments of their other orders. Kế toán applies it (an offset receipt); a change of mind goes
 * through Sales. Not taken off the debt or the credit limit (TT-12). Hidden while the customer has none.
 */
export function CustomerCreditsCard() {
  const permissions = useMyPermissions();
  const allowed = useHasPermission(CREDITS_PERMISSION) && !permissions.isPending;
  const totals = useMyCreditTotals(allowed);
  const list = useMyCredits(PAGE, allowed);
  if (!allowed) return null;
  const failed = (totals.isError && !totals.data) || (list.isError && !list.data);
  if (failed) {
    return (
      <section className={`${CARD} space-y-3`} aria-labelledby="customer-credits-heading">
        <h2
          id="customer-credits-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Khoản trừ
        </h2>
        <Alert tone="warning" title="Chưa tải được khoản trừ của bạn.">
          {describeApiError(totals.error ?? list.error)}
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          onClick={() => {
            void totals.refetch();
            void list.refetch();
          }}
        >
          Thử lại
        </Button>
      </section>
    );
  }
  const credits = list.data?.items ?? [];
  if (!totals.data || credits.length === 0) return null;
  const currency = totals.data.currency;
  return (
    <section className={`${CARD} space-y-3`} aria-labelledby="customer-credits-heading">
      <div>
        <h2
          id="customer-credits-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Khoản trừ
        </h2>
        <p className="text-ink-secondary text-sm">
          Số tiền bạn chọn giữ lại thay vì nhận hoàn. Kế toán dùng khoản trừ để trừ vào đợt thanh
          toán của đơn khác của bạn; khoản trừ không hết hạn. Muốn đổi lại thành hoàn tiền, hãy chat
          với Sale.
        </p>
      </div>
      <MoneyFigures
        label="Khoản trừ của bạn"
        figures={[
          {
            label: "Khoản trừ còn lại",
            value: formatMoney(totals.data.remaining, currency),
            note: `${formatNumber(totals.data.openCount)} khoản còn dùng được`,
          },
        ]}
      />
      <ul className="space-y-2 text-sm" aria-label="Các khoản trừ">
        {credits.map((credit) => (
          <li
            key={credit.creditId}
            className="border-border-default flex flex-wrap items-start justify-between gap-2 rounded-[var(--r-md)] border p-3"
          >
            <div className="min-w-0">
              <p className="text-ink-primary font-mono font-medium">{credit.code}</p>
              <Link
                href={STORE_ROUTES.account.orders.detail(credit.sourceOrderId)}
                className="text-accent focus-visible:ring-accent inline-flex min-h-11 items-center rounded text-xs underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
              >
                Từ đơn {credit.sourceOrderNumber ?? ""}
              </Link>
              <CreditSource credit={credit} />
            </div>
            <div className="space-y-1 text-right tabular-nums">
              <ToneBadge size="sm" {...customerCreditStatusMeta(credit.status)} />
              <p className="text-ink-primary font-semibold">
                Còn {formatMoney(credit.remaining, credit.currency)}
              </p>
              <p className="text-ink-tertiary text-xs">
                Giữ {formatMoney(credit.amount, credit.currency)} · đã dùng{" "}
                {formatMoney(credit.usedAmount, credit.currency)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
