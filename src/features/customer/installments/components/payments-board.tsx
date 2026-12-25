"use client";

import { useEffect, useState } from "react";

import { bringIntoView } from "@/lib/bring-into-view";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { isPayable, type Installment } from "@/lib/installments";

import {
  PAYMENT_PARTS,
  closedRows,
  opensPaid,
  owingRows,
  partOf,
  type PaymentFilter,
} from "../filters";
import { ClosedInstallments } from "./closed-installments";
import { DebtReconciliationCard } from "./debt-reconciliation-card";
import { InstallmentGroup } from "./installment-group";
import { LaterRow } from "./later-row";
import { MoneyFrame } from "./money-frame";
import { PaymentSlip, SLIP_ID } from "./payment-slip";

import type { ReactNode } from "react";

/** One order's rows together, in the order the first of each comes: the most pressing order leads. */
function byOrder(rows: readonly Installment[]) {
  const groups = new Map<string, [Installment, ...Installment[]]>();
  for (const row of rows) {
    const key = `${row.orderId}:${row.contractId}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups];
}

const part = "scroll-mt-[calc(var(--header-h)+1.5rem)]";

/** What a part of the list is, how many installments it holds and what they come to. */
function PartHeading({ id, title, rows }: { id: string; title: string; rows: Installment[] }) {
  const sum = rows.reduce((total, { outstanding }) => total + outstanding, 0);
  return (
    <h2 id={id} className="text-sub font-semibold tabular-nums">
      {title}
      <span className="text-support text-ink-secondary font-normal">
        {" "}
        · {formatNumber(rows.length)} đợt · {formatMoney(sum, rows[0]?.currency)}
      </span>
    </h2>
  );
}

/** A part of the page under the list. */
export const moneyBlock = "border-border-default border-t py-8";

/**
 * What is to be paid, what is due order by order and what is not due yet one line each, and beside it the slip to pay it with. The slip starts at the installment the page
 * was opened for, else at the most pressing one, and keeps to what the customer takes from then on. With nothing to pay,
 * the reconciliation of what was paid lies in its place.
 */
export function PaymentsBoard({
  installments,
  filter,
  targetId,
  invoiceOrders,
  children,
}: {
  installments: readonly Installment[];
  filter: PaymentFilter;
  targetId: string | null;
  invoiceOrders: ReadonlySet<string>;
  /** What stands under the list, each in a `moneyBlock`. */
  children?: ReactNode;
}) {
  const { due, later } = owingRows(installments);
  const payable = [...due, ...later];
  const target = installments.find((row) => row.installmentId === targetId);
  const [shownId, setShownId] = useState(
    () => (target && isPayable(target) ? target : payable[0])?.installmentId,
  );
  const shown = installments.find((row) => row.installmentId === shownId) ?? payable[0];

  // An address that names a part of the page leads to it; a linked installment brings itself into the window.
  const place = target ? null : partOf(filter);
  useEffect(() => {
    if (place) bringIntoView(document.getElementById(place));
  }, [place]);

  const show = (installmentId: string) => {
    setShownId(installmentId);
    // Beside the list it is in the window already; on a narrow one it stands above it.
    bringIntoView(document.getElementById(SLIP_ID), "nearest");
  };

  return (
    <MoneyFrame
      aside={
        shown ? (
          <PaymentSlip rows={payable} shown={shown} onShow={show} />
        ) : (
          <DebtReconciliationCard paper />
        )
      }
    >
      <div className="@container">
        {due.length > 0 ? (
          <section aria-labelledby="payments-due-heading" id={PAYMENT_PARTS.due} className={part}>
            <PartHeading id="payments-due-heading" title="Đến hạn" rows={due} />
            <div className="mt-5 mb-14 space-y-10">
              {byOrder(due).map(([key, group]) => (
                <InstallmentGroup
                  key={key}
                  rows={group}
                  shownId={shown?.installmentId}
                  targetId={targetId}
                  invoiced={invoiceOrders.has(group[0].orderId)}
                  onShow={show}
                />
              ))}
            </div>
          </section>
        ) : null}
        {later.length > 0 ? (
          <section
            aria-labelledby="payments-later-heading"
            id={PAYMENT_PARTS.later}
            className={part}
          >
            <PartHeading id="payments-later-heading" title="Chưa đến hạn" rows={later} />
            <ul
              aria-label="Các đợt chưa đến hạn"
              className="mt-4 mb-12 @max-[40rem]:[--action:0rem] @[40rem]:[--action:9.5rem]"
            >
              {later.map((installment) => (
                <LaterRow
                  key={installment.installmentId}
                  installment={installment}
                  linked={installment.installmentId === targetId}
                  shown={installment.installmentId === shown?.installmentId}
                  onShow={() => show(installment.installmentId)}
                />
              ))}
            </ul>
          </section>
        ) : null}
        <ClosedInstallments
          id={PAYMENT_PARTS.paid}
          title="Đã thanh toán"
          rows={closedRows(installments, "PAID")}
          initiallyOpen={opensPaid(filter) || target?.status === "PAID"}
          targetId={targetId}
        />
        <ClosedInstallments
          title="Đã hủy"
          rows={closedRows(installments, "CANCELLED")}
          initiallyOpen={filter === "tat-ca" || target?.status === "CANCELLED"}
          targetId={targetId}
        />
        {children}
        {shown ? <DebtReconciliationCard className={moneyBlock} /> : null}
      </div>
    </MoneyFrame>
  );
}
