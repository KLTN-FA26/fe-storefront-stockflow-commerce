"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/order-order-detail-header-text";

import { formatDateTime } from "@/lib/format/date";

import { CopyOrderNumber } from "./copy-order-number";
import { OrderHeaderActions } from "./order-header-actions";

import type { Order } from "../types";

function BackToOrders() {
  return (
    <Link
      href={STORE_ROUTES.account.orders.list}
      className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
    >
      <ChevronLeft aria-hidden className="mr-1 size-4" />
      {FLOW_TEXT.orderDetailHeaderText1}
    </Link>
  );
}
export function OrderDetailHeader({
  order,
  returnHref,
}: {
  order: Order;
  returnHref: string | null;
}) {
  return (
    <div className="border-border-default border-b pb-3.5">
      <BackToOrders />
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-ink-primary text-xl font-bold sm:text-2xl">
            {FLOW_TEXT.orderDetailHeaderText2}
          </h1>
          {/* Two items, not one run of text: on a phone "Đặt lúc …" takes its own line, so no "·" is left starting a
                line; from sm up they share one line with the dot between them. */}
          <div className="text-ink-secondary mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm">
            <span className="inline-flex items-center gap-x-1">
              <span>
                {FLOW_TEXT.orderDetailHeaderText3}{" "}
                <span className="text-ink-primary font-mono font-semibold tabular-nums">
                  {order.orderNumber}
                </span>
              </span>
              <CopyOrderNumber orderNumber={order.orderNumber} />
            </span>
            <span className="basis-full sm:basis-auto">
              <span aria-hidden="true" className="hidden sm:inline">
                ·{" "}
              </span>
              {FLOW_TEXT.orderDetailHeaderText4}
              {formatDateTime(order.placedAt)}
            </span>
          </div>
        </div>
        <OrderHeaderActions order={order} returnHref={returnHref} />
      </div>
    </div>
  );
}
