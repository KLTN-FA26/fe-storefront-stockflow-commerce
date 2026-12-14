/**
 * Nhãn ngoại lệ của từng đợt giao như khách thấy (17 §5.2, §5.5): "Giao thất bại" khi đợt còn ca giao thất bại chưa đóng
 * (cờ "Giao thất bại — chờ xử lý", kể cả "Chờ khách hẹn lại"); "Giao thiếu" khi đợt có thẻ "Giao thiếu N thùng" chưa xong
 * (chờ cửa hàng xử lý / chờ Sale thực hiện). Selector THUẦN.
 */

import type { StatusMeta } from "@/lib/domain/status-map";
import type { CustomerShortfallCard } from "@/lib/domain/shortfall-card";

import { isOpenDeliveryFailure } from "./delivery-failure-labels";
import type { CustomerDeliveryFailure } from "./delivery-failure-schemas";

export const BATCH_EXCEPTION_META = {
  failed: { label: "Giao thất bại", tone: "danger" },
  shortfall: { label: "Giao thiếu", tone: "warning" },
} as const satisfies Record<string, StatusMeta>;

export type BatchExceptions = ReadonlyMap<number, readonly StatusMeta[]>;

export function batchExceptionsOf(
  failures: readonly CustomerDeliveryFailure[],
  cards: readonly Pick<CustomerShortfallCard, "status" | "deliveryBatchSeq">[],
): BatchExceptions {
  const bySeq = new Map<number, StatusMeta[]>();
  const add = (seq: number | null | undefined, meta: StatusMeta) => {
    if (seq == null) return;
    const list = bySeq.get(seq) ?? [];
    if (!list.includes(meta)) list.push(meta);
    bySeq.set(seq, list);
  };
  for (const failure of failures) {
    if (isOpenDeliveryFailure(failure)) add(failure.deliveryBatchSeq, BATCH_EXCEPTION_META.failed);
  }
  for (const card of cards) {
    if (card.status === "SENT" || card.status === "ANSWERED") {
      add(card.deliveryBatchSeq, BATCH_EXCEPTION_META.shortfall);
    }
  }
  return bySeq;
}
