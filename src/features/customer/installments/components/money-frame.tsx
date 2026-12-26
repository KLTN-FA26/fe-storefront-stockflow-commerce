"use client";

import Link from "next/link";

import { DeskCover, DeskTitle, deskColumn, deskTab } from "@/components/storefront/desk/desk-page";
import { STORE_ROUTES } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format/money";

import { dueWords } from "../due-words";
import { paymentsTotals } from "../filters";
import { useMyPayments } from "../queries";

import type { ReactNode } from "react";

const SIDES = [
  { href: STORE_ROUTES.account.payments, label: "Các đợt thanh toán" },
  { href: STORE_ROUTES.account.invoices, label: "Hóa đơn" },
] as const;

/** The one figure the page is for, large, and what stands behind it. Its lines keep their room while they are read. */
function DueNow() {
  const { query, denied } = useMyPayments();
  if (denied || (query.isError && !query.data)) return null;
  if (!query.data) {
    // Bars inside the very lines that will be written there: nothing below moves when they are.
    const bar = "bg-bg-muted inline-block h-[0.75em] max-w-full rounded-[var(--r-sm)]";
    return (
      <div
        aria-hidden="true"
        className="mt-5 max-w-[42rem] animate-pulse motion-reduce:animate-none"
      >
        <p className="text-support">
          <span className={cn(bar, "w-36")} />
        </p>
        <p className="text-chapter">
          <span className={cn(bar, "w-88")} />
        </p>
        <p className="text-support mt-1">
          <span className={cn(bar, "w-full")} />
          <span className={cn(bar, "w-88")} />
        </p>
      </div>
    );
  }
  const { items } = query.data;
  const totals = paymentsTotals(items);
  const money = (amount: number) => formatMoney(amount, items[0]?.currency);
  const words =
    items.length > 0
      ? dueWords(totals, money)
      : "Lịch thanh toán có ở đây sau khi hợp đồng được ký.";
  return (
    <div aria-live="polite" className="mt-5 max-w-[42rem]">
      {totals.dueNow.count > 0 ? (
        <>
          <p className="text-support font-medium">Số tiền đến hạn</p>
          <p className="text-chapter text-print-pale font-semibold tabular-nums">
            {money(totals.dueNow.amount)}
          </p>
        </>
      ) : (
        <p className="text-section font-semibold text-balance">
          {items.length > 0
            ? "Quý khách không có khoản nào đến hạn."
            : "Quý khách chưa có đợt thanh toán nào."}
        </p>
      )}
      {words ? <p className="text-support mt-1 text-pretty tabular-nums">{words}</p> : null}
    </div>
  );
}

/**
 * "Thanh toán" has two sides, what is to be paid and what was invoiced for it: one cover for both, so going from one to
 * the other keeps one's place. `aside` is a paper that lies beside the page, over the cover's lower edge, and stays in the
 * window while the list goes by; on a narrow window it stands between the two.
 */
export function MoneyFrame({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  const pathname = usePagePath();
  return (
    <div data-full="" className="grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr]">
      <div className="col-start-1 row-start-1">
        <DeskCover
          tone="indigo"
          foot={
            <nav aria-label="Trang thanh toán" className="-mx-1 flex gap-7 overflow-x-auto px-1">
              {SIDES.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={href === pathname ? "page" : undefined}
                  className={deskTab}
                >
                  {label}
                </Link>
              ))}
            </nav>
          }
        >
          <DeskTitle>Thanh toán</DeskTitle>
          <DueNow />
        </DeskCover>
      </div>
      {aside ? (
        <div className="pointer-events-none relative col-start-1 row-start-2 lg:row-span-3 lg:row-start-1">
          <div className={cn(deskColumn, "h-full pt-7 lg:pb-20")}>
            <div className="pointer-events-auto lg:sticky lg:top-[calc(var(--header-h)+0.75rem)] lg:ml-auto lg:w-[28.5rem]">
              {aside}
            </div>
          </div>
        </div>
      ) : null}
      <div className={cn(deskColumn, "col-start-1 row-start-3 pt-7 pb-20")}>
        <div className={cn(aside && "lg:pr-[32rem]")}>{children}</div>
      </div>
    </div>
  );
}
