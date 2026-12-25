import { parseAsStringLiteral } from "nuqs";

import { FilterPill } from "@/components/storefront/filter-pill";

import type { OrderStatus } from "../types";

/**
 * The views of the orders list (SF-UX-28), by the BE's `status`: every order, the ones waiting for a signature or a
 * payment, the ones we are at work on (their contract, their goods, their delivery), the ones that have arrived, the ones
 * called off.
 */
const VIEWS = {
  "tat-ca": { label: "Tất cả", statuses: undefined },
  // Not "waiting for you": an order the customer has signed stays PENDING_CONTRACT until the company has signed too.
  "can-xu-ly": {
    label: "Chờ ký, chờ thanh toán",
    statuses: ["PENDING_CONTRACT", "PENDING_PAYMENT"],
  },
  "dang-lam": {
    label: "Đang làm",
    statuses: [
      "DRAFT",
      "CONFIRMED",
      "AWAITING_STOCK",
      "IN_PRODUCTION",
      "READY_TO_FULFILL",
      "PICKING",
      "PARTIALLY_FULFILLED",
      "PACKED",
      "IN_FULFILMENT",
      "ON_HOLD",
      "SHIPPED",
      "DELIVERY_FAILED",
    ],
  },
  "da-giao": {
    label: "Đã giao",
    statuses: [
      "DELIVERED",
      "RETURN_REQUESTED",
      "RETURNED",
      "REFUNDED",
      "PARTIALLY_REFUNDED",
      "COMPLETED",
      "CLOSED",
    ],
  },
  "da-huy": { label: "Đã hủy", statuses: ["CANCELLED"] },
} as const satisfies Record<
  string,
  { label: string; statuses: readonly OrderStatus[] | undefined }
>;

export type OrderView = keyof typeof VIEWS;
const ORDER_VIEWS = Object.keys(VIEWS) as OrderView[];

export const viewStatuses = (view: OrderView): readonly OrderStatus[] | undefined =>
  VIEWS[view].statuses;

/** `?xem=can-xu-ly` keeps the view in the URL, shareable and kept on Back. */
export const orderViewParser = parseAsStringLiteral(ORDER_VIEWS)
  .withDefault("tat-ca")
  .withOptions({ history: "push", scroll: false });

export function OrderViewTabs({
  view,
  onChange,
}: {
  view: OrderView;
  onChange: (view: OrderView) => void;
}) {
  return (
    <div role="group" aria-label="Lọc đơn hàng" className="flex flex-wrap gap-2">
      {ORDER_VIEWS.map((option) => (
        <FilterPill
          key={option}
          active={view === option}
          aria-pressed={view === option}
          onClick={() => onChange(option)}
        >
          {VIEWS[option].label}
        </FilterPill>
      ))}
    </div>
  );
}
