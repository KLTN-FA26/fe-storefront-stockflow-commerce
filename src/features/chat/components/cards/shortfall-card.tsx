import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { ShortfallCardView } from "@/components/storefront/shortfall-card-view";
import type { CustomerShortfallCard } from "@/lib/domain/shortfall-card";

import { CARD_LINK } from "./card-frame";

/**
 * DELIVERY_SHORTFALL — thẻ "Giao thiếu N thùng" (16 §4.6 bước 22a): hệ thống đăng ngay khi shipment "Đã giao, có ngoại
 * lệ" có thùng thiếu do bên bán; thẻ cập nhật tại chỗ. Chỉ để xem (GT-43): khách thống nhất hướng xử lý với Sale, Sale ghi
 * lại. Không LPN, ảnh, sự cố, ghi chú nội bộ (BR-07) — schema khách không đọc các ô đó.
 */
export function ShortfallChatCard({ payload }: { payload: CustomerShortfallCard }) {
  return (
    <div className="max-w-md space-y-2">
      <ShortfallCardView card={payload} />
      <Link
        href={`${STORE_ROUTES.account.orders.detail(payload.orderId)}?tab=shipping`}
        className={CARD_LINK}
      >
        Xem đơn hàng
      </Link>
    </div>
  );
}
