"use client";

import { useState } from "react";

import { Skeleton } from "@/components/shared";
import { Notice } from "@/components/storefront/desk/notice";
import { BACKEND_FINAL_LABELS as FINAL } from "@/constants/backend-final-round";
import { Facts, PaperHead } from "@/components/storefront/desk/paper";
import { describeApiError } from "@/lib/api/describe-error";
import { formatMoney } from "@/lib/format/money";
import {
  isNoInstallments,
  useMyOrderInstallments,
  withRemaindersAfterOriginals,
  type OrderInstallments,
} from "@/lib/installments";

import { MyInstallmentRow } from "@/features/customer/installments/components/my-installment-row";

import { nextPayable, paymentSummary } from "../selectors";
import { ContractPaymentPlan } from "./order-contract-schedule";

import type { ContractInstallment } from "../contract-schemas";
import type { Order } from "../types";

/** An order that ended before a contract was signed has no installments, and none will come. */
const ENDED_STATUSES: ReadonlySet<Order["status"]> = new Set(["CANCELLED", "RETURNED"]);

/** How much is paid and how much is left, before the installments that make it up. */
function Summary({ order, plan }: { order: Order; plan: OrderInstallments }) {
  const money = (amount: number) => formatMoney(amount, plan.currency);
  const { rows, cancelled } = paymentSummary(order, plan);
  return (
    <>
      <Facts
        facts={[
          rows.includes("outstanding")
            ? { name: "Còn phải thanh toán", value: money(plan.outstanding) }
            : null,
          rows.includes("paid")
            ? {
                name: cancelled ? "Quý khách đã thanh toán" : "Đã thanh toán",
                value: money(plan.paid),
              }
            : null,
          rows.includes("total") ? { name: "Tổng có thuế GTGT", value: money(plan.total) } : null,
        ]}
      />
      {cancelled && plan.outstanding <= 0 ? (
        <p className="text-support max-w-[44em] text-pretty">
          Đơn đã hủy nên các đợt chưa trả không còn phải thanh toán.
        </p>
      ) : null}
    </>
  );
}

/**
 * Which installments show their transfer details: the ones the customer opened, else (`null`) the
 * one due now, so paying takes no extra tap (SF-UX-29).
 */
export function openedInstallments(
  opened: ReadonlySet<string> | null,
  plan: OrderInstallments | undefined,
): ReadonlySet<string> {
  if (opened) return opened;
  const due = nextPayable(plan);
  return new Set(due ? [due.installmentId] : []);
}

/** Before the contract is signed (404 INSTALLMENT_NOT_FOUND): what it will ask for, read from the contract sent. */
function PlanAhead({ order, plan }: { order: Order; plan: readonly ContractInstallment[] }) {
  if (ENDED_STATUSES.has(order.status)) {
    return <p className="text-support">Đơn đã hủy, không có khoản nào phải thanh toán.</p>;
  }
  return (
    <>
      <p className="text-support max-w-[44em] text-pretty">{FINAL.scheduleInContract}</p>
      <ContractPaymentPlan plan={plan} />
    </>
  );
}

/**
 * How the order is paid (kltn-docs 15): the installments of its sales contract, what each still owes
 * and, for one that does, how to transfer for it.
 */
export function OrderPaymentCard({
  order,
  opened,
  onOpenedChange,
  invoiceHref,
  plan = [],
}: {
  order: Order;
  /**
   * Installments whose transfer details are open; null for the default (the one due now). Left out,
   * the card keeps this itself; the order page holds it so the status hero can open one.
   */
  opened?: ReadonlySet<string> | null;
  onOpenedChange?: (opened: ReadonlySet<string>) => void;
  invoiceHref?: string | undefined;
  /** The payment plan of a contract sent to be signed. */
  plan?: readonly ContractInstallment[] | undefined;
}) {
  const [own, setOwn] = useState<ReadonlySet<string> | null>(null);
  const query = useMyOrderInstallments(order.orderId);
  const open = openedInstallments(opened !== undefined ? opened : own, query.data);
  const change = onOpenedChange ?? setOwn;

  return (
    <section className="@container space-y-7" aria-labelledby="order-payment-heading">
      <PaperHead
        id="order-payment-heading"
        title="Thanh toán"
        number={query.data?.contractNumber ? `Theo hợp đồng ${query.data.contractNumber}` : null}
      />
      {query.isPending ? (
        <Skeleton
          role="status"
          aria-label="Đang tải"
          className="h-40 w-full rounded-[var(--r-sm)]"
        />
      ) : isNoInstallments(query.error) ? (
        <PlanAhead order={order} plan={plan} />
      ) : query.error ? (
        <Notice
          urgent
          title="Chưa tải được lịch thanh toán"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        >
          {describeApiError(query.error)}
        </Notice>
      ) : query.data ? (
        <>
          <Summary order={order} plan={query.data} />
          {/* Each row opens the receipts of what was paid; the transfers of every order are listed on the payments page. */}
          <ul aria-label="Các đợt thanh toán">
            {withRemaindersAfterOriginals(query.data.installments).map((installment) => (
              <MyInstallmentRow
                key={installment.installmentId}
                installment={installment}
                withTransfer
                grouped
                invoiceHref={invoiceHref}
                open={open.has(installment.installmentId)}
                onOpenChange={(next) => {
                  const updated = new Set(open);
                  if (next) updated.add(installment.installmentId);
                  else updated.delete(installment.installmentId);
                  change(updated);
                }}
              />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
