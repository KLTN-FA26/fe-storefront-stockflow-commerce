"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { ToneWord } from "@/components/storefront/tone-badge";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { lastDayToSendBack } from "@/lib/domain/return-window";
import { formatDate } from "@/lib/format/date";
import { RETURN_REASON_LABEL, returnStatusMeta, useMyOrderReturns } from "@/lib/returns";

import { returnAmount } from "../order-claims";

import type { Order } from "../types";

export const RETURNS_PERMISSION = "sales-rmas:READ";
/**
 * Chỉ đơn đã có lần giao mới có thể có yêu cầu trả hàng — kể cả đơn giữ một phần hàng, phần còn lại
 * đã về kho (`PARTIALLY_RETURNED`, WF-05 BE-35).
 */
const SHIPPED_STATES = new Set([
  "DELIVERED",
  "PARTIALLY_DELIVERED",
  "PARTIALLY_RETURNED",
  "RETURNED",
]);

const RECEIVED = new Set(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS"]);

/** The returns of an order, once it can have any; asked for once, whoever on the page reads them. */
export function useReturnsOfOrder(order: Order | undefined) {
  const permissions = useMyPermissions();
  const allowed =
    useHasPermission(RETURNS_PERMISSION) &&
    !permissions.isPending &&
    order !== undefined &&
    (SHIPPED_STATES.has(order.deliveryState ?? "") ||
      // WF-05 TH-1: a delivered shipment of an order whose later ones are still on their way.
      (order.shipments ?? []).some(({ status }) => RECEIVED.has(status)));
  const { data } = useMyOrderReturns(order?.orderId ?? "", allowed);
  return allowed ? data : undefined;
}

/** Các yêu cầu trả hàng của đơn, mới nhất trước; mỗi cái dẫn tới trang theo dõi của nó. */
export function OrderReturnsCard({ order }: { order: Order }) {
  const returns = useReturnsOfOrder(order) ?? [];
  if (returns.length === 0) return null;

  return (
    <section aria-labelledby="order-returns-heading">
      <h3 id="order-returns-heading" className="text-support font-semibold">
        Yêu cầu trả hàng
      </h3>
      <ul className="border-border-default divide-border-default mt-3 divide-y border-y">
        {returns.map((request) => {
          const meta = returnStatusMeta(request);
          const due =
            request.status === "AWAITING_RETURN" ? lastDayToSendBack(request.returnDeadline) : null;
          return (
            <li key={request.id}>
              <Link
                href={STORE_ROUTES.account.returns.detail(request.id)}
                className="hover:bg-bg-subtle text-note flex flex-wrap items-center gap-x-6 gap-y-1 py-4 transition-colors"
              >
                <span className="min-w-0 flex-1">
                  <span className="text-support block font-semibold">
                    {RETURN_REASON_LABEL[request.reasonCode]}
                  </span>{" "}
                  <span className="text-ink-secondary block tabular-nums">
                    {returnAmount(request, order)} · gửi {formatDate(request.requestedAt)} ·{" "}
                    {request.rmaNumber}
                  </span>
                </span>
                <ToneWord
                  label={due ? `${meta.label}, hạn ${formatDate(due)}` : meta.label}
                  tone={meta.tone}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
