"use client";

import { ShortfallCardView } from "@/components/storefront/shortfall-card-view";

import { useMyShortfallCards } from "../shortfall-queries";
import type { Order } from "../types";

/** Đơn có thể có thẻ: có shipment "Đã giao, có ngoại lệ" (thẻ tự lập từ kết quả giao — GT-28). */
export const mayHaveShortfallCards = (order: Pick<Order, "shipments">) =>
  (order.shipments ?? []).some((shipment) => shipment.status === "DELIVERED_WITH_EXCEPTIONS");

/**
 * Thẻ "Giao thiếu N thùng" trên trang đơn (17 §4.16, §5.2) — chỉ để xem (GT-43): khách thống nhất hướng xử lý với Sale,
 * Sale ghi lại. Tiền dư sau khi bớt nằm ở mục Hoàn tiền của đơn. Không có thẻ → không vẽ gì.
 */
export function OrderShortfallCards({ order }: { order: Order }) {
  const cards = useMyShortfallCards(order.orderId, mayHaveShortfallCards(order));
  if (!cards.data?.length) return null;
  return (
    <section aria-label="Giao thiếu" className="space-y-3">
      {cards.data.map((card) => (
        <ShortfallCardView key={card.cardId} card={card} />
      ))}
    </section>
  );
}
