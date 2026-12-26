import { ORDER_INVOICES_LABELS } from "@/constants/order-invoices";
import { orderSteps, stepAt, type DealStepId, type DealSteps } from "@/lib/domain/deal-steps";
import { placeOfOrder, type OrderPlace } from "@/lib/domain/order-way";
import { invoiceNumberText, type CustomerEInvoice } from "@/lib/einvoices";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import type { OrderInstallments } from "@/lib/installments";
import type { OrderRefund } from "@/lib/refunds";

import { contractStateMeta } from "./contract-labels";
import type { OpenDelivery } from "./delivery-words";
import { DELIVERY_STATE_LABEL } from "./labels";
import { displayGroup } from "./lifecycle";
import { hasGoodsOnTheRoad } from "./order-tracking-rules";
import { productionFact } from "./production-words";
import { refundWords } from "./refund-words";
import { hasBeenDelivered } from "./selectors";

import type { Contract } from "./contract-schemas";
import type { Order, OrderCard } from "./types";

/** How far an order of a list has come. `open`: its row speaks of a delivery that is not settled, not of its state. */
export const cardPlace = (
  order: Pick<OrderCard, "status" | "statusGroup" | "deliveryState">,
  open: boolean,
): OrderPlace | null =>
  placeOfOrder(displayGroup(order), open ? "open" : hasGoodsOnTheRoad(order) ? "out" : null);

/** What has been read of an order beside itself; undefined while it has not. */
export interface OrderPapers {
  contract?: Contract | null | undefined;
  installments?: OrderInstallments | undefined;
  invoices?: readonly CustomerEInvoice[] | undefined;
  /** Which delivery the order is at and when: "Lần giao 2, 24/12". The cover above has its state. */
  delivery?: string | null | undefined;
  /** A delivery that is not settled: it says more than the order's own delivery state. */
  open?: Pick<OpenDelivery, "state"> | null | undefined;
  /** The money paid for goods the customer will not get: it says more than how much was paid. */
  refund?: OrderRefund | null | undefined;
}

const paidOf = (plan: OrderInstallments | undefined) =>
  plan
    ? {
        paid: plan.installments.filter(({ status }) => status === "PAID").length,
        total: plan.installments.filter(({ status }) => status !== "CANCELLED").length,
      }
    : { paid: undefined, total: undefined };

/** The contract, once it has been asked for: `null` is an order without one, `undefined` one not read (yet). */
function contractFact(contract: Contract | null | undefined, steps: DealSteps): string {
  if (contract === null) return steps.contract === "off" ? "Không có hợp đồng" : "Chưa có hợp đồng";
  if (!contract) return steps.contract === "done" ? "Đã ký" : "Đang cập nhật";
  return contract.signedOn
    ? `Đã ký ngày ${formatDate(contract.signedOn)}`
    : contractStateMeta(contract).label;
}

/** The invoices there are: those that count, and beside them how many another one took the place of. */
function invoicesFact(invoices: readonly CustomerEInvoice[]): string {
  const replaced = invoices.filter(({ status }) => status === "REPLACED").length;
  const [first, second] = invoices;
  if (first && !second) return `Số ${invoiceNumberText(first)}`;
  return [
    `${formatNumber(invoices.length - replaced)} hóa đơn`,
    replaced > 0 ? `${formatNumber(replaced)} đã thay` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** What the sheets say that an order called off, or sent back whole, will not come to; its contract speaks for itself. */
const CALLED_OFF: Partial<Record<DealStepId, string>> = {
  payments: "Đã dừng",
  production: "Không sản xuất",
  shipping: "Không giao",
  invoices: "Không có hóa đơn",
};

/** The steps of one order, each with the one thing to know of its paper. */
export function orderSheets(
  order: Order,
  { contract, installments, invoices, delivery, open, refund }: OrderPapers,
) {
  const { paid, total } = paidOf(installments);
  const owed = refundWords(refund);
  const steps = orderSteps({
    group: displayGroup(order),
    wentOut: hasGoodsOnTheRoad(order),
    paid,
    total,
    invoiced: invoices && invoices.length > 0,
  });
  const facts: Record<DealStepId, string> = {
    quote: order.sourceQuoteNumber ?? "Không qua báo giá",
    contract: contractFact(contract, steps),
    payments: total ? `Đã trả ${paid}/${total} đợt` : "Theo hợp đồng",
    production: productionFact(order, steps),
    shipping:
      delivery ??
      open?.state ??
      (steps.shipping === "next" || !order.deliveryState
        ? "Sau khi in xong"
        : DELIVERY_STATE_LABEL[order.deliveryState]),
    invoices: invoices?.length
      ? invoicesFact(invoices)
      : invoices && hasBeenDelivered(order)
        ? ORDER_INVOICES_LABELS.issuing
        : "Sau mỗi đợt giao",
  };
  return (Object.keys(facts) as DealStepId[]).map((id) => {
    // Money still to go back is the one thing of such an order that is not over.
    if (id === "payments" && owed) {
      return { id, state: owed.open ? ("now" as const) : ("done" as const), fact: owed.fact };
    }
    // Called off since, but a contract both sides signed is a paper that came to be.
    if (id === "contract" && steps.contract === "off" && contract?.signedOn) {
      return { id, state: "done" as const, fact: facts.contract };
    }
    return { id, state: steps[id], fact: (steps[id] === "off" && CALLED_OFF[id]) || facts[id] };
  });
}

/**
 * The paper to open an order on, told by the order alone so that it stays the one that lies open while the others are
 * read: where the work stands; once the goods came, how they came; of a cancelled order, what becomes of the money.
 */
export function openingSheet(
  order: Pick<Order, "status" | "statusGroup" | "deliveryState">,
): DealStepId {
  const group = displayGroup(order);
  if (group === "CANCELLED") return "payments";
  const step = stepAt({ group, wentOut: hasGoodsOnTheRoad(order) });
  return step === null || step === "invoices" ? "shipping" : step;
}
