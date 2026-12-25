"use client";
import Link from "next/link";
import { STORE_ROUTES } from "@/constants";
import type { Installment } from "@/lib/installments";
import { MyInstallmentRow } from "./my-installment-row";

// Input is already urgency-sorted: the group with the most urgent installment comes first.
export function InstallmentGroups({
  rows,
  targetId,
  invoiceOrders,
}: {
  rows: readonly Installment[];
  targetId?: string | null;
  invoiceOrders?: ReadonlySet<string>;
}) {
  const groups = new Map<string, Installment[]>();
  for (const row of rows) {
    const key = `${row.orderId}:${row.contractId}`;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return (
    <div className="space-y-5">
      {[...groups].map(([key, items]) => {
        const first = items[0]!;
        const orderHref = STORE_ROUTES.account.orders.detail(first.orderId);
        return (
          <section
            key={key}
            className="space-y-3"
            aria-label={`Đơn ${first.orderNumber} · ${first.contractNumber}`}
          >
            <h2 className="flex flex-wrap gap-x-3 text-sm font-semibold">
              <Link
                className="text-accent inline-flex min-h-11 items-center gap-1 hover:underline"
                href={orderHref}
              >
                Đơn <span className="font-mono">{first.orderNumber}</span>
              </Link>
              <Link
                className="text-accent inline-flex min-h-11 items-center font-mono hover:underline"
                href={`${orderHref}?tab=contract`}
              >
                {first.contractNumber}
              </Link>
            </h2>
            <ul className="space-y-3" aria-label="Các đợt thanh toán">
              {items.map((installment) => (
                <MyInstallmentRow
                  key={`${installment.installmentId}:${targetId === installment.installmentId}`}
                  installment={installment}
                  withTransfer
                  grouped
                  deepLinked={targetId === installment.installmentId}
                  invoiceHref={
                    invoiceOrders?.has(installment.orderId)
                      ? `${orderHref}?tab=invoices`
                      : undefined
                  }
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
