"use client";

import { STORE_ROUTES } from "@/constants";
import { DealCover } from "@/components/storefront/desk/deal-cover";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { orderLineName } from "../selectors";
import { CopyOrderNumber } from "./copy-order-number";
import { OrderHeaderActions } from "./order-header-actions";

import type { OrderStanding } from "../order-standing";
import type { Order } from "../types";
import type { ReactNode } from "react";

/** What the cover says, one sentence a line. It stands in a paragraph, where a real list may not. */
function Lines({ says }: Pick<OrderStanding, "says">) {
  if (says.length < 2) return says[0] ?? null;
  return (
    <span role="list" className="block tabular-nums">
      {says.map((line) => (
        <span key={line} role="listitem" className="block">
          {line}
        </span>
      ))}
    </span>
  );
}

/**
 * The cover of an order: its goods by the name the customer gave them, large beside them, and in one sentence where the
 * order stands. The number and the day are for looking it up; the next thing to do is the one solid button.
 */
export function OrderCover({
  order,
  standing,
  returnHref,
  next,
  writes = false,
}: {
  order: Order;
  standing: OrderStanding;
  returnHref: string | null;
  /** The next step, when there is one. */
  next: ReactNode | null;
  /** The next step is to write to us: that is not offered a second time. */
  writes?: boolean;
}) {
  const first = order.lines[0];
  const others = order.lines.length - 1;
  return (
    <DealCover
      back={{ href: STORE_ROUTES.account.orders.list, label: "Đơn hàng" }}
      goods={order.lines.map((line) => ({
        said: [line.designName, line.productName, line.variantName, line.sku],
        src: line.previewUrl,
      }))}
      title={(first && orderLineName(first)) ?? first?.sku ?? `Đơn ${order.orderNumber}`}
      about={
        <>
          {others > 0 ? <span>và {formatNumber(others)} mặt hàng khác ·</span> : null}
          <span>Đơn {order.orderNumber}</span>
          <CopyOrderNumber orderNumber={order.orderNumber} />
          <span>đặt ngày {formatDate(order.placedAt)}</span>
        </>
      }
      state={standing.state}
      says={standing.says.length > 0 ? <Lines says={standing.says} /> : null}
    >
      {next}
      <OrderHeaderActions order={order} returnHref={returnHref} leads={!next} writes={!writes} />
    </DealCover>
  );
}
