import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The place itself with the company's truck, as the landing shows it (`scripts/render-truck-day.mjs`). */
export const ABOUT_PICTURE = {
  src: "/print/truck-dock.webp",
  alt: "Xe tải StockFlow đỗ trước cửa kho lúc chiều tối",
} as const;

export const ABOUT: ReadingPageContent = {
  title: "Về chúng tôi",
  description:
    "Chúng tôi in ly giấy, ly nhựa và túi kraft theo thiết kế riêng của doanh nghiệp, bán theo thùng, chỉ bán cho doanh nghiệp.",
  updated: "2026-12-22",
  summary: [
    "Chúng tôi in ly giấy, ly nhựa và túi kraft theo thiết kế riêng của từng doanh nghiệp, bán theo thùng.",
  ],
  sections: [
    {
      id: "lam-gi",
      title: "Chúng tôi làm gì",
      blocks: [
        {
          kind: "p",
          text: "Chúng tôi nhận in bốn loại ly và hai loại túi. Hàng in theo thiết kế bạn gửi và theo mẫu in bạn đã duyệt. Xem [Sản phẩm nhận in](/san-pham).",
        },
        {
          kind: "p",
          text: "Chúng tôi chỉ bán cho doanh nghiệp có mã số thuế, không bán lẻ. Tài khoản do Sale mở sau khi bạn gửi [yêu cầu mở tài khoản](/mo-tai-khoan).",
        },
      ],
    },
    { id: "phap-nhan", title: "Pháp nhân", slot: "seller" },
    {
      id: "lam-va-giao",
      title: "Hàng được làm và giao thế nào",
      blocks: [
        {
          kind: "p",
          text: "Ly và túi được in tại xưởng của công ty. Hàng in xong về kho trong thùng carton; mỗi thùng có nhãn ghi mã hàng, tên hàng, số lượng và mã thùng. Kho giữ và xuất hàng theo nguyên thùng.",
        },
        {
          kind: "p",
          text: "Mỗi đơn giao bằng xe của công ty, nguyên chuyến, theo các đợt giao ghi trong hợp đồng. Xem [Giao hàng](/giao-hang).",
        },
      ],
    },
    {
      id: "lam-viec-voi-ai",
      title: "Bạn làm việc với ai",
      blocks: [
        {
          kind: "p",
          text: `Mỗi doanh nghiệp có một Sale phụ trách. Bạn chat với Sale trong tài khoản, ${FACTS.chatDays}, ${FACTS.chatHours}. Thiết kế, báo giá, hợp đồng, thanh toán và theo dõi giao hàng đều nằm trong tài khoản đó.`,
        },
      ],
    },
  ],
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt in" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
