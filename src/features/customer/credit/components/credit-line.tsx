"use client";

import Link from "next/link";

import { Notice } from "@/components/storefront/desk/notice";
import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { creditSummary, useMyCreditPosition, type CreditSummary } from "@/lib/credit-position";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { textLink } from "../../shared/links";

/** What is left of the limit, large, and the bar of what is used with its two figures at its ends. */
function Limit({ credit }: { credit: CreditSummary }) {
  const money = (amount: number) => formatMoney(amount, credit.currency);
  const used = Math.min(100, Math.round((credit.exposure / credit.limit) * 100));
  return (
    <>
      <p className="text-note text-ink-secondary">Còn dùng được</p>
      <p className="text-chapter font-semibold tabular-nums">{money(credit.available)}</p>
      <div
        role="img"
        aria-label={`Đã dùng ${used}% hạn mức`}
        className="bg-bg-muted my-3 h-2.5 overflow-hidden rounded-full"
      >
        <div className="bg-accent h-full rounded-full" style={{ width: `${used}%` }} />
      </div>
      <p className="text-note flex flex-wrap justify-between gap-x-6 tabular-nums">
        <span>
          Đang nợ <span className="font-semibold">{money(credit.exposure)}</span>
        </span>
        <span>
          Hạn mức <span className="font-semibold">{money(credit.limit)}</span>
        </span>
      </p>
    </>
  );
}

function Owed({ credit }: { credit: CreditSummary }) {
  return (
    <>
      <p className="text-note text-ink-secondary">Đang nợ</p>
      <p className="text-chapter font-semibold tabular-nums">
        {formatMoney(credit.exposure, credit.currency)}
      </p>
      {credit.hasCredit ? null : <p className="text-note">Quý khách chưa có hạn mức công nợ.</p>}
    </>
  );
}

/**
 * How much the customer may still order to pay after delivery (SFCREDIT; kltn-docs 15 §4.3, 18 §2). Read from
 * GET /orders/credit-position/me, and absent while that is not known: a customer without credit must not be shown a
 * credit warning. One with neither credit nor anything owed is told so; the page has the way to ask for it beside this
 * (BE PR #490, handoff A3).
 */
export function CreditLine() {
  const signedIn = useSignedIn() === true;
  const query = useMyCreditPosition(signedIn);
  if (query.isPending && signedIn) {
    return (
      <div role="status" aria-label="Đang tải công nợ">
        <span
          aria-hidden="true"
          className="block animate-pulse space-y-3 motion-reduce:animate-none"
        >
          <span className="bg-bg-muted block h-7 w-28 rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted block h-13 w-88 max-w-full rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted block h-2.5 w-full rounded-full" />
        </span>
      </div>
    );
  }
  if (!query.data) return null;

  const credit = creditSummary(query.data);
  return (
    <section aria-labelledby="credit-heading" className="space-y-5">
      <div>
        <h2 id="credit-heading" className="text-sub mb-1 flex min-h-11 items-center font-semibold">
          Công nợ
        </h2>
        {!credit ? (
          <p className="text-support text-pretty">Quý khách chưa có hạn mức công nợ.</p>
        ) : (
          <>
            {credit.limit > 0 ? (
              <Limit credit={credit} />
            ) : credit.exposure > 0 ? (
              <Owed credit={credit} />
            ) : null}
            {/* The part paid on signing is not in the exposure (15 BR-10): said, so "0 ₫" owed over an overdue first part
                does not read as a contradiction (UI/UX 27/11, sf-03). */}
            <p className="text-note text-ink-secondary mt-2 text-pretty">
              {credit.termDays ? `Trả trong ${credit.termDays} ngày sau khi giao hàng. ` : null}
              Công nợ gồm các đợt trả sau giao hàng và phí hủy đơn chưa trả, không gồm đợt trả khi
              ký hợp đồng.
            </p>
          </>
        )}
      </div>

      {credit?.overdue ? (
        <Notice
          urgent
          title={
            credit.overdueAmount > 0
              ? `Trong công nợ có ${formatMoney(credit.overdueAmount, credit.currency)} quá hạn${
                  credit.oldestOverdueDueDate
                    ? ` từ ${formatDate(credit.oldestOverdueDueDate)}`
                    : ""
                }.`
              : "Trong công nợ có khoản quá hạn."
          }
        >
          Hợp đồng mới được gửi sau khi khoản này được thanh toán.{" "}
          <Link href={STORE_ROUTES.account.payments} className={textLink}>
            Chuyển khoản
          </Link>
        </Notice>
      ) : null}
      {credit?.hasCredit && credit.limit <= 0 ? (
        <Notice title="Hạn mức công nợ của Quý khách là 0 ₫.">
          {/* 15 BR-11 (BE PR #486): the credit review comes before the contract is sent. Who reviews it is the shop's
              business, not the customer's. */}
          Đơn có đợt trả sau giao hàng cần được duyệt công nợ trước khi hợp đồng được gửi cho Quý
          khách.
        </Notice>
      ) : null}
    </section>
  );
}
