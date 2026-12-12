"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { ShortfallCardView } from "@/components/storefront/shortfall-card-view";
import { describeBeRefusal } from "@/lib/api/describe-error";
import { SHORTFALL_ERROR_MESSAGES, type CustomerShortfallCard } from "@/lib/domain/shortfall-card";

import { useChooseShortfallInChat } from "../../shortfall-card-api";
import { CARD_LINK } from "./card-frame";

/**
 * DELIVERY_SHORTFALL — thẻ "Giao thiếu N thùng" (16 §4.6 bước 22a): hệ thống đăng ngay khi shipment "Đã giao, có ngoại
 * lệ" có thùng thiếu do bên bán. Khách (chủ đơn) chọn giao bù / bớt và xác nhận trên thẻ; thẻ cập nhật tại chỗ. Không LPN,
 * ảnh, sự cố, ghi chú nội bộ (BR-07) — schema khách không đọc các ô đó.
 */
export function ShortfallChatCard({
  conversationId,
  payload,
  canAct,
}: {
  conversationId: string;
  payload: CustomerShortfallCard;
  canAct: boolean;
}) {
  const choose = useChooseShortfallInChat(conversationId);
  return (
    <div className="max-w-md space-y-2">
      <ShortfallCardView
        card={payload}
        canAct={canAct}
        pending={choose.isPending}
        error={choose.isError ? describeBeRefusal(choose.error, SHORTFALL_ERROR_MESSAGES) : null}
        onChoose={(choice) =>
          choose.mutate({
            orderId: payload.orderId,
            cardId: payload.cardId,
            choice,
            version: payload.version,
          })
        }
      />
      <Link
        href={`${STORE_ROUTES.account.orders.detail(payload.orderId)}?tab=shipping`}
        className={CARD_LINK}
      >
        Xem đơn hàng
      </Link>
    </div>
  );
}
