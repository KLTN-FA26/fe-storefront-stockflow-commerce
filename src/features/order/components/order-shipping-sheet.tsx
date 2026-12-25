import type { CustomerShortfallCard } from "@/lib/domain/shortfall-card";
import { goodsSummary } from "@/lib/domain/goods-count";
import type { Installment } from "@/lib/installments";

import {
  batchWindow,
  batchesToCome,
  effectiveWindowOf,
  installmentsOfBatch,
} from "../contract-labels";
import { displayGroup } from "../lifecycle";
import { TRACKED_GROUPS, hasGoodsOnTheRoad } from "../order-tracking-rules";

import { OrderCompletionHint } from "./order-completion-hint";
import { ContractDeliverySchedule } from "./order-contract-schedule";
import { OrderDeliveryCard } from "./order-delivery-card";
import { OrderReturnsCard } from "./order-returns-card";

import type { Contract, DeliverySchedule } from "../contract-schemas";
import type { Order } from "../types";

/**
 * All the order holds of its deliveries: the ones that left, what the customer may still ask of them, and the batches of
 * the contract still to come. The next of those is what the sheet opens on while nothing has left.
 */
export function OrderShippingSheet({
  order,
  contract,
  schedule,
  installments,
  cards,
  claims,
}: {
  order: Order;
  contract: Contract | null | undefined;
  schedule: DeliverySchedule | null | undefined;
  installments: readonly Installment[] | undefined;
  cards: readonly CustomerShortfallCard[] | undefined;
  /** What each delivery says of returns, by its shipment's code. */
  claims?: ReadonlyMap<string, string> | undefined;
}) {
  const group = displayGroup(order);
  const batches = contract?.deliverySchedule ?? [];
  const toCome =
    group === "CANCELLED" || order.deliveryState === "DELIVERED"
      ? []
      : batchesToCome(batches, schedule?.batches);
  const next = toCome[0];
  const inForce = effectiveWindowOf(schedule?.batches.find(({ seq }) => seq === next?.seq));
  // An order that comes at one go is told whole by the road: a list of one would say its days and its goods again.
  const [only, ...more] = batches;
  const toldAbove =
    only !== undefined &&
    more.length === 0 &&
    !inForce?.moved &&
    installmentsOfBatch(installments ?? [], { seq: only.seq, batchId: undefined }).length === 0;
  return (
    <OrderDeliveryCard
      order={order}
      tracked={TRACKED_GROUPS.has(group) || hasGoodsOnTheRoad(order)}
      cards={cards}
      claims={claims}
      paidUp={
        installments !== undefined &&
        installments.length > 0 &&
        installments.every(({ status, outstanding }) => status === "CANCELLED" || outstanding <= 0)
      }
      planned={
        next
          ? {
              name: batches.length > 1 ? `Đợt ${next.seq}` : "Đơn này",
              window: inForce?.window ?? batchWindow(next),
              goods: goodsSummary(
                next.lines.map(({ cartons, units }) => ({ cartons, pieces: units })),
              ),
            }
          : null
      }
      contractNumber={contract?.contractNumber}
    >
      <OrderCompletionHint order={order} />
      <OrderReturnsCard order={order} />
      {toldAbove ? null : (
        <ContractDeliverySchedule
          title={toCome.length < batches.length ? "Các đợt còn lại" : "Lịch giao"}
          batches={toCome}
          effective={schedule ?? undefined}
          installments={installments}
        />
      )}
    </OrderDeliveryCard>
  );
}
