import { GoodsLine } from "@/components/storefront/desk/paper";
import { ToneWord } from "@/components/storefront/tone-badge";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { installmentTitle, type Installment } from "@/lib/installments";

import {
  batchInstallmentText,
  batchStateMeta,
  batchWindow,
  effectiveWindowOf,
  installmentDue,
  installmentsBesidePlan,
  installmentsOfBatch,
  installmentStanding,
} from "../contract-labels";
import { orderLineName } from "../selectors";
import type { ReactNode } from "react";
import type { StatusMeta } from "@/lib/domain/status-map";
import type {
  ContractBatch,
  ContractInstallment,
  DeliveryBatchView,
  DeliverySchedule,
} from "../contract-schemas";

/** What a batch's `value` is (L-9): its goods with their tax, the order's fees not included. Said once, under the list. */
export const BATCH_VALUE_LABEL = "Giá trị từng đợt đã có thuế GTGT, chưa gồm phí.";

/** One installment's line, in danger once it is overdue. */
function InstallmentLine({ installment, text }: { installment: Installment; text: string }) {
  return (
    <li
      className={cn("tabular-nums", installment.overdue ? "text-danger-ink" : "text-ink-secondary")}
    >
      {text}
    </li>
  );
}

/**
 * Where one batch stands (E-SF1): the day it was delivered, and what its installments still ask - before delivery what
 * must be paid to receive it, after delivery the due day of what is paid once received.
 */
function BatchStanding({
  view,
  installments,
}: {
  view: DeliveryBatchView | undefined;
  installments: readonly Installment[];
}) {
  return (
    <>
      {view?.deliveredAt ? (
        <p className="mt-1 font-semibold tabular-nums">
          Đã giao ngày {formatDate(view.deliveredAt)}
        </p>
      ) : null}
      {installments.length > 0 ? (
        <ul aria-label="Thanh toán của đợt giao" className="mt-1">
          {installments.map((installment) => (
            <InstallmentLine
              key={installment.installmentId}
              installment={installment}
              text={`${installmentTitle(installment)} · ${batchInstallmentText(installment)}`}
            />
          ))}
        </ul>
      ) : null}
    </>
  );
}

const row = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-3 py-5";

/**
 * Lịch giao: each batch's window, its goods and its value (14 §4.3 step 11). With the schedule in force (`effective`, 17
 * §5.2, BR-28) the window shown is the one in force; a batch that was moved says from when and why. Without it (not
 * loaded, or nothing for a batch) the contract's own window stays on screen.
 *
 * With the order's installments (E-SF1) each batch also shows where it stands and the installments tied to it; the rest
 * are in the plan beside it. Never the cartons the warehouse holds (QUYET-DINH C5).
 */
export function ContractDeliverySchedule({
  batches,
  effective,
  installments = [],
  title = "Lịch giao",
}: {
  batches: readonly ContractBatch[];
  effective?: DeliverySchedule | undefined;
  installments?: readonly Installment[] | undefined;
  /** What the list is called where it has only some of the batches. */
  title?: string;
}) {
  if (batches.length === 0) return null;
  return (
    <section>
      <h3 className="text-support font-semibold">{title}</h3>
      <ol
        className="border-border-default divide-border-default text-note mt-3 divide-y border-y"
        aria-label={title}
      >
        {batches.map((batch) => {
          const view = effective?.batches.find((b) => b.seq === batch.seq);
          const inForce = effectiveWindowOf(view);
          const state = batchStateMeta(view);
          const tied = installmentsOfBatch(installments, {
            seq: batch.seq,
            batchId: view?.batchId,
          });
          return (
            <li key={batch.seq} className={row}>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-support font-semibold">Đợt {batch.seq}</span>
                  <span className="tabular-nums">{inForce?.window ?? batchWindow(batch)}</span>
                  {state ? <ToneWord {...state} /> : null}
                </p>
                {inForce?.moved ? (
                  <p className="text-warning-ink mt-1 tabular-nums">{inForce.moved}</p>
                ) : null}
                <BatchStanding view={view} installments={tied} />
              </div>
              <p className="text-support font-semibold tabular-nums">{formatMoney(batch.value)}</p>
              <ul className="col-span-2 grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] gap-x-8 gap-y-3">
                {batch.lines.map((line) => (
                  <li key={line.orderLineId}>
                    <GoodsLine
                      size="sm"
                      said={[line.designName, line.productName, line.variantName, line.sku]}
                      src={line.previewUrl}
                      name={orderLineName(line) ?? line.sku ?? "Hàng của đợt"}
                    >
                      <p className="text-ink-secondary tabular-nums">
                        {formatNumber(line.cartons)} thùng ({formatNumber(line.units)} cái)
                      </p>
                    </GoodsLine>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      <p className="text-note text-ink-secondary mt-3">{BATCH_VALUE_LABEL}</p>
    </section>
  );
}

/** One payment: which it is and when it falls due, what it comes to and how it stands. */
function PlanRow({
  name,
  amount,
  standing,
}: {
  name: ReactNode;
  amount: string;
  standing: StatusMeta | null;
}) {
  return (
    <li className={row}>
      <div className="min-w-0">
        <p>{name}</p>
      </div>
      <div className="text-right tabular-nums">
        <p className="text-support font-semibold">{amount}</p>
        {standing ? <ToneWord {...standing} /> : null}
      </div>
    </li>
  );
}

/**
 * Lịch thanh toán: each installment, when it is due, its share and amount (14 §4.3 step 12), and once the contract is
 * signed how it stands. A fee the order was given since then (an address changed after signing) follows the plan.
 */
export function ContractPaymentPlan({
  plan,
  installments = [],
}: {
  plan: readonly ContractInstallment[];
  installments?: readonly Installment[] | undefined;
}) {
  const beside = installmentsBesidePlan(installments, plan);
  if (plan.length === 0 && beside.length === 0) return null;
  return (
    <section>
      <h3 className="text-support font-semibold">Lịch thanh toán</h3>
      <ol
        className="border-border-default divide-border-default text-note mt-3 divide-y border-y"
        aria-label="Lịch thanh toán"
      >
        {plan.map((item) => {
          const installment = installments.find(({ seq }) => seq === item.seq);
          return (
            <PlanRow
              key={item.seq}
              name={
                <>
                  <span className="text-support font-semibold">Đợt {item.seq}</span>
                  {` · ${installmentDue(item)}`}
                  {item.percent != null ? ` · ${formatNumber(item.percent)}%` : null}
                </>
              }
              amount={formatMoney(item.amount)}
              standing={installment ? installmentStanding(installment) : null}
            />
          );
        })}
        {beside.map((installment) => (
          <PlanRow
            key={installment.installmentId}
            name={
              <span className="text-support font-semibold">{installmentTitle(installment)}</span>
            }
            amount={formatMoney(installment.amount, installment.currency)}
            standing={installmentStanding(installment)}
          />
        ))}
      </ol>
    </section>
  );
}
