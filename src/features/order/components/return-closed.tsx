"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DealCover } from "@/components/storefront/desk/deal-cover";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import {
  deliveredText,
  numberedDeliveries,
  pastDeliveries,
  type ReturnableLine,
} from "../return-form";
import { orderLineName } from "../selectors";
import { OrderReturnsCard } from "./order-returns-card";
import { windowText } from "./return-deliveries";

import type { Order } from "../types";
import type { ReturnClosedReason } from "@/lib/returns";

/** Why the customer cannot open a return here (BE `ReturnRequest.requireReturnable`). */
const REASONS = {
  NOT_DELIVERED: {
    state: "Hàng chưa giao tới",
    says: () => "Khi hàng đã giao tới, Quý khách gửi được yêu cầu trả hàng cho lần giao đó.",
  },
  WINDOW_CLOSED: {
    state: "Đã hết hạn trả hàng",
    says: (days) =>
      `Chúng tôi nhận yêu cầu trong ${days} ngày kể từ ngày giao. Hàng có lỗi phát hiện muộn, Quý khách nhắn cho chúng tôi.`,
  },
  // Every delivered unit is claimed by a return (open or settled, WF-05 Q-15), or the order is closed.
  NOT_RETURNABLE: {
    state: "Không còn hàng nào trả được",
    says: () =>
      "Hàng của đơn đã có yêu cầu trả hàng, hoặc đơn đã đóng. Quý khách cần trả thêm thì nhắn cho chúng tôi.",
  },
  NOT_ALLOWED: {
    state: "Chưa gửi được yêu cầu ở đây",
    says: () =>
      "Tài khoản này chưa tự gửi được yêu cầu trả hàng. Quý khách nhắn cho chúng tôi để được hỗ trợ.",
  },
  // Delivered in several shipments, but this BE names none of them: the customer cannot say which delivery the goods
  // came on (RETURN_SHIPMENT_REQUIRED), so Sales open it for them.
  DELIVERY_UNKNOWN: {
    state: "Chưa gửi được yêu cầu ở đây",
    says: () =>
      "Đơn được giao nhiều lần nhưng chưa xác định được hàng muốn trả thuộc lần nào. Quý khách nhắn cho chúng tôi để mở yêu cầu.",
  },
} satisfies Record<
  ReturnClosedReason | "NOT_ALLOWED" | "DELIVERY_UNKNOWN",
  { state: string; says: (days: number) => string }
>;

/**
 * An order whose goods cannot be claimed here: why not, in one sentence over its goods, and whom to turn to. Below, what
 * the reason rests on: the days of its deliveries, and the claims there are already.
 */
export function ReturnClosed({
  order,
  why,
  windowDays,
  linesOf,
}: {
  order: Order;
  why: keyof typeof REASONS;
  /** The contract's complaint period, else the BE default. */
  windowDays: number;
  linesOf: (shipmentId: string) => readonly ReturnableLine[];
}) {
  const { state, says } = REASONS[why];
  const deliveries = why === "WINDOW_CLOSED" ? pastDeliveries(order, windowDays) : [];
  const detail = STORE_ROUTES.account.orders.detail(order.orderId);
  const first = order.lines[0];
  const others = order.lines.length - 1;
  return (
    <div data-full="">
      <DealCover
        back={{ href: detail, label: `Đơn ${order.orderNumber}` }}
        goods={order.lines.map((line) => ({
          said: [line.designName, line.productName, line.variantName, line.sku],
          src: line.previewUrl,
        }))}
        title={(first && orderLineName(first)) ?? first?.sku ?? `Đơn ${order.orderNumber}`}
        about={others > 0 ? `và ${formatNumber(others)} mặt hàng khác` : null}
        state={state}
        says={says(windowDays)}
      >
        <Link
          href={STORE_ROUTES.chat.about("ORDER", order.orderId)}
          className={cta({ size: "screen" })}
        >
          Nhắn cho chúng tôi
        </Link>
        <Link href={detail} className={cta({ size: "screen", look: "outline" })}>
          Về đơn hàng
        </Link>
      </DealCover>
      <div
        className={cn(deskColumn, "grid items-start gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-2")}
      >
        {deliveries.length > 0 ? (
          <section aria-labelledby="return-deliveries-heading">
            <h3 id="return-deliveries-heading" className="text-support font-semibold">
              Đã giao
            </h3>
            <ul className="border-border-default divide-border-default mt-3 divide-y border-y">
              {numberedDeliveries(order, deliveries).map(({ shipment, number }) => (
                <li key={number} className="text-note py-4 tabular-nums">
                  <p className="text-support font-semibold">
                    {deliveries.length > 1 ? `Lần giao ${number}` : "Lần giao"}
                    {shipment.deliveredAt ? ` ngày ${formatDate(shipment.deliveredAt)}` : null}
                  </p>
                  {shipment.lines ? (
                    <p className="text-ink-secondary text-pretty">
                      {deliveredText(linesOf(shipment.shipmentId ?? ""))}
                    </p>
                  ) : null}
                  <p>{windowText(shipment)}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <OrderReturnsCard order={order} />
      </div>
    </div>
  );
}
