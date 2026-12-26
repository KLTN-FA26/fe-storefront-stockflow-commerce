import type { OrderDisplayGroupKey } from "./status-map";

/**
 * The way of an order as its customer follows it: a stage for each state it goes through, so that two orders that read
 * differently never stand at the same one. The papers of its docket (`deal-steps.ts`) are fewer, and each is there
 * through several of these states: they do not tell how far it has come.
 */
export const ORDER_WAY = [
  "quote",
  "drafting",
  "signing",
  "payment",
  "confirmation",
  "production",
  "preparing",
  "shipping",
  "receiving",
] as const;
export type OrderStageId = (typeof ORDER_WAY)[number];

export const ORDER_STAGE_LABEL: Readonly<Record<OrderStageId, string>> = {
  quote: "Báo giá",
  drafting: "Lập hợp đồng",
  signing: "Ký hợp đồng",
  payment: "Thanh toán",
  confirmation: "Xác nhận đơn",
  production: "Sản xuất",
  preparing: "Chuẩn bị hàng",
  shipping: "Giao hàng",
  receiving: "Nhận hàng",
};

/**
 * The stage each state of an order is that of; `past`: all of them lie behind it, though it may be sent back since. Null
 * for one that was called off, and for a state that does not say where the order is.
 */
const STAGE: Readonly<Record<OrderDisplayGroupKey, OrderStageId | "past" | null>> = {
  CONTRACT_UPDATING: "drafting",
  AWAITING_CONTRACT: "signing",
  AWAITING_PAYMENT: "payment",
  CONFIRMED: "confirmation",
  // Two states of ours, one to the customer: both read "Đang sản xuất".
  AWAITING_STOCK: "production",
  IN_PRODUCTION: "production",
  PREPARING: "preparing",
  SHIPPING: "shipping",
  DELIVERED: "receiving",
  RETURN_REQUESTED: "past",
  COMPLETED: "past",
  CLOSED: "past",
  RETURNED: "past",
  PARTIALLY_RETURNED: "past",
  UNDER_REVIEW: null,
  UNKNOWN: null,
  CANCELLED: null,
};

/** Where a quote or an order stands on that way. */
export interface OrderPlace {
  /** How many stages it has come to, the one it stands at included. */
  reached: number;
  /** The stage it stands at; null once all of them are behind it. */
  stage: OrderStageId | null;
  /** The state beside it is that stage's own. Its number is shown only then: another state would seem to share it. */
  counted: boolean;
}

const placeAt = (stage: OrderStageId, counted: boolean): OrderPlace => ({
  reached: ORDER_WAY.indexOf(stage) + 1,
  stage,
  counted,
});

/**
 * What the deliveries of an order tell beside its own state. `out`: some of its goods have left the warehouse. `open`:
 * one of them is not settled, nobody took the goods or cartons are missing, and its customer reads that instead.
 */
export type DeliveryKnown = "out" | "open";

/** Where an order stands by the state its customer reads, never by what was paid; null where there is no telling. */
export function placeOfOrder(
  group: OrderDisplayGroupKey,
  delivery?: DeliveryKnown | null,
): OrderPlace | null {
  if (group === "CANCELLED") return null;
  const heldOnTheRoad = group === "UNDER_REVIEW" && delivery === "out";
  if (delivery === "open" || heldOnTheRoad) return placeAt("shipping", false);
  const stage = STAGE[group];
  if (stage === "past") return { reached: ORDER_WAY.length, stage: null, counted: false };
  return stage && placeAt(stage, true);
}

/** Where a quote stands that no order can be seen of yet; null once none will come of it. */
export function placeOfQuote(status: string | null | undefined): OrderPlace | null {
  switch (status) {
    case null:
    case undefined:
    case "EXPIRED":
    case "CANCELLED":
      return null;
    // Its state tells what the customer answered, the stage what we do about it.
    case "ACCEPTED":
    case "CONVERTED":
      return placeAt("drafting", false);
    default:
      return placeAt("quote", status === "SENT");
  }
}

/** "Bước 8/9", to stand beside the state; null where that state is not the stage's own. */
export const stepOf = ({ reached, stage, counted }: OrderPlace): string | null =>
  stage && counted ? `Bước ${reached}/${ORDER_WAY.length}` : null;

/** The place in words, for those who cannot see how far its line is filled. */
export function placeSaid({ reached, stage, counted }: OrderPlace): string {
  if (!stage) return `Xong cả ${ORDER_WAY.length} bước`;
  const name = ORDER_STAGE_LABEL[stage];
  return counted
    ? `Bước ${reached} trên ${ORDER_WAY.length}: ${name}`
    : `Đang ở bước ${name.toLowerCase()}`;
}
