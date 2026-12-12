import { PackageX } from "lucide-react";

import {
  DELIVERY_FAILURE_CARD,
  deliveryFailureFeeText,
  deliveryFailureStateText,
} from "../delivery-failure-labels";

import type { CustomerDeliveryFailure } from "../delivery-failure-schemas";
import type { Order } from "../types";

/**
 * "Giao hàng chưa thành công" (P7 — 17 §4.15, §5.7; ca cũ D58 §2.K): mỗi ca một dòng — Sale sẽ liên hệ (kèm hạn trả lời),
 * sẽ giao lại (riêng / kèm đợt n / tới địa chỉ mới), giữ hàng chờ khách nhận, đã giao lại, đã chấm dứt. Ca cũ: mỗi lô hãng mang về một dòng — đang về kho, chờ khách trả lời (kèm ngày cuối),
 * sẽ giao lại (chuyến riêng / cùng đợt n), đã giao lại, đã huỷ phần chưa giao, hoặc không cần làm gì. Phí giao lại chỉ hiện
 * khi đã thu. Khách không có thao tác nào ở đây — nút "Chat với Sale" ở thẻ hỗ trợ. Không có dữ liệu nội bộ (nguyên nhân,
 * nhân viên, ghi chú, số gợi ý).
 */
export function OrderDeliveryDecisions({
  failures,
  currency,
}: {
  failures: readonly CustomerDeliveryFailure[];
  currency: Order["currency"];
}) {
  if (failures.length === 0) return null;
  const C = DELIVERY_FAILURE_CARD;
  return (
    <div className="space-y-2">
      <h3 className="text-ink-primary text-sm font-semibold">{C.title}</h3>
      <ul className="space-y-2" aria-label={C.title}>
        {failures.map((failure, index) => {
          const state = deliveryFailureStateText(failure);
          const fee = deliveryFailureFeeText(failure, currency);
          return (
            <li
              key={failure.shipmentId ?? index}
              className="border-border-default bg-bg-subtle flex gap-2 rounded-[var(--r-md)] border p-3 text-sm"
            >
              <PackageX aria-hidden className="text-warning mt-0.5 size-4 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <p className="text-ink-primary font-medium">
                  {failures.length > 1 ? C.lot(index + 1) : C.title}
                  {failure.shipmentCode ? (
                    <span className="text-ink-secondary ml-1 font-mono text-xs">
                      {failure.shipmentCode}
                    </span>
                  ) : null}
                </p>
                {state ? <p className="text-ink-secondary">{state}</p> : null}
                {fee ? <p className="text-ink-primary tabular-nums">{fee}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
