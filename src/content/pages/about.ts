import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The place itself with the company's truck, as the landing shows it (`scripts/render-truck-day.mjs`). */
export const ABOUT_PICTURE = {
  src: "/print/truck-dock.webp",
  alt: "Xe tải StockFlow đỗ trước cửa kho lúc chiều tối",
} as const;

/** What leaves the plant: a carton, and what its label says. */
export const ABOUT_CARTON = {
  text: "Hàng in xong được đóng thùng carton và nhập kho.",
  label: "Nhãn thùng",
  fields: ["Mã hàng", "Tên hàng", "Số lượng", "Mã thùng"],
} as const;

export const ABOUT: ReadingPageContent = {
  title: "Giới thiệu",
  description:
    "StockFlow in ly giấy, ly nhựa và túi kraft theo thiết kế riêng, cung cấp cho khách hàng doanh nghiệp. Thông tin pháp nhân, sản xuất, giao hàng và đầu mối làm việc.",
  updated: "2026-12-22",
  summary: [
    "StockFlow in ly giấy, ly nhựa và túi kraft theo thiết kế riêng, cung cấp cho khách hàng doanh nghiệp.",
  ],
  sections: [
    {
      id: "lam-gi",
      title: "Lĩnh vực hoạt động",
      point: "Chúng tôi nhận in bốn loại ly và hai loại túi.",
      blocks: [
        { kind: "figure", name: "products" },
        {
          kind: "p",
          text: "Hàng được sản xuất theo thiết kế do khách hàng cung cấp và mẫu in khách hàng đã duyệt. Xem [Sản phẩm](/san-pham).",
        },
        {
          kind: "p",
          text: "Khách hàng là doanh nghiệp có mã số thuế; chúng tôi không bán lẻ. Nhân viên kinh doanh mở tài khoản sau khi tiếp nhận [yêu cầu mở tài khoản](/mo-tai-khoan).",
        },
      ],
    },
    { id: "phap-nhan", title: "Pháp nhân", slot: "seller" },
    {
      id: "lam-va-giao",
      title: "Sản xuất và giao hàng",
      ground: true,
      point: "Ly và túi được in tại cơ sở sản xuất của chúng tôi.",
      blocks: [
        { kind: "figure", name: "carton" },
        {
          kind: "p",
          text: "Hàng được lưu kho và xuất kho theo nguyên thùng, giao bằng xe của công ty theo các đợt giao hàng ghi trong hợp đồng. Xem [Giao hàng](/giao-hang).",
        },
      ],
    },
    {
      id: "lam-viec-voi-ai",
      title: "Đầu mối làm việc",
      point: "Mỗi khách hàng có một nhân viên kinh doanh phụ trách.",
      blocks: [
        {
          kind: "p",
          text: `Khách hàng trao đổi với nhân viên kinh doanh qua chat, ${FACTS.chatDays}, ${FACTS.chatHours}. Thiết kế, báo giá, hợp đồng, thanh toán và theo dõi giao hàng được thực hiện trong tài khoản.`,
        },
      ],
    },
  ],
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt hàng" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
