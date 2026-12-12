"use client";

import { ShortfallCardView } from "@/components/storefront/shortfall-card-view";

import { describeError } from "../errors";
import { useChooseMyShortfall, useMyShortfallCards } from "../shortfall-queries";
import type { Order } from "../types";

/** Đơn có thể có thẻ: có shipment "Đã giao, có ngoại lệ" (thẻ tự lập từ kết quả giao — GT-28). */
export const mayHaveShortfallCards = (order: Pick<Order, "shipments">) =>
  (order.shipments ?? []).some((shipment) => shipment.status === "DELIVERED_WITH_EXCEPTIONS");

/**
 * Thẻ "Giao thiếu N thùng" trên trang đơn (17 §4.16 bước 72, §5.2): khách chọn giao bù / bớt và xác nhận ngay tại đây
 * (cũng chọn được trong chat). Không có thẻ → không vẽ gì. Lỗi hiện trên đúng thẻ vừa chọn.
 */
export function OrderShortfallCards({ order }: { order: Order }) {
  const cards = useMyShortfallCards(order.orderId, mayHaveShortfallCards(order));
  const choose = useChooseMyShortfall();
  if (!cards.data?.length) return null;
  const failedCard = choose.isError ? choose.variables?.cardId : undefined;
  return (
    <section aria-label="Giao thiếu" className="space-y-3">
      {cards.data.map((card) => (
        <ShortfallCardView
          key={card.cardId}
          card={card}
          canAct
          pending={choose.isPending && choose.variables?.cardId === card.cardId}
          error={failedCard === card.cardId ? describeError(choose.error) : null}
          onChoose={(choice) =>
            choose.mutate({
              orderId: order.orderId,
              cardId: card.cardId,
              choice,
              version: card.version,
            })
          }
        />
      ))}
    </section>
  );
}
