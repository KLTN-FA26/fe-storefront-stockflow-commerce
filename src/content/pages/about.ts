import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const ABOUT: ReadingPageContent = {
  title: "Về chúng tôi",
  description:
    "Chúng tôi in ly giấy, ly nhựa và túi kraft theo thiết kế riêng của doanh nghiệp, bán theo thùng, chỉ bán cho doanh nghiệp.",
  updated: "2026-12-22",
  summary: [
    "Chúng tôi in ly giấy, ly nhựa và túi kraft theo thiết kế riêng của từng doanh nghiệp, bán theo thùng và chỉ bán cho doanh nghiệp.",
    "Thiết kế, báo giá, hợp đồng, thanh toán và theo dõi giao hàng đều làm trong một tài khoản, với một nhân viên Sale phụ trách.",
  ],
  sections: [
    {
      id: "lam-gi",
      title: "Chúng tôi làm gì",
      blocks: [
        {
          kind: "p",
          text: "Chúng tôi nhận in sáu loại hàng: ly giấy trắng, ly giấy kraft, ly nhựa PET, ly nhựa PP, túi kraft nâu và túi kraft trắng. Hàng in theo thiết kế bạn gửi và theo mẫu in bạn đã duyệt. Xem [Sản phẩm nhận in](/san-pham).",
        },
        {
          kind: "p",
          text: "Chúng tôi chỉ bán cho doanh nghiệp có mã số thuế, không bán lẻ. Tài khoản do nhân viên mở sau khi bạn gửi [yêu cầu mở tài khoản](/mo-tai-khoan).",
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
          text: "Ly và túi được in tại xưởng của công ty hoặc xưởng đối tác. Hàng in xong về kho trong thùng carton; mỗi thùng có nhãn ghi mã hàng, tên hàng, số lượng và mã thùng. Kho giữ và xuất hàng theo nguyên thùng.",
        },
        {
          kind: "p",
          text: "Mỗi đơn giao bằng xe của công ty, nguyên chuyến, theo các đợt ghi trong hợp đồng. Xem [Giao hàng](/giao-hang).",
        },
      ],
    },
    {
      id: "lam-viec-voi-ai",
      title: "Bạn làm việc với ai",
      blocks: [
        {
          kind: "p",
          text: `Mỗi doanh nghiệp có một nhân viên Sale phụ trách. Bạn chat với Sale trong tài khoản, ${FACTS.chatDays}, ${FACTS.chatHours}. Thiết kế của bạn do Sale xem trước và Điều phối sản xuất duyệt kỹ thuật.`,
        },
      ],
    },
  ],
  related: [
    { href: "/quy-trinh-dat-hang", label: "Quy trình đặt in" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
