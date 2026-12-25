import { FACTS } from "../facts";

import type { PageText, Rich } from "../types";

interface SlipPart {
  moment: string;
  due: string;
  note: string;
  /** What this part sets going, and on what condition; of the last one, what it takes to have it. */
  once: string;
  sets: string;
  href?: string;
}

interface Rule {
  id: string;
  title: string;
  text: Rich;
}

interface PaymentContent extends PageText {
  /** The day the text was last changed. */
  updated: string;
  summary: string;
  /** The slip of the opening: the moments an order is paid at. What the three make together is said over them. */
  key: {
    id: string;
    name: string;
    says: string;
    sample: string;
    payer: string;
    /** Who pays, until the visitor has tried a name of their own: ours is the seller's. */
    anybody: string;
    items: readonly SlipPart[];
  };
  /** The one line of the transfer the customer writes, as the server composes it, and what becomes of the money. */
  transfer: {
    id: string;
    title: string;
    where: Rich;
    sample: string;
    parts: readonly { name: string; written: string }[];
    results: readonly { when: string; then: string }[];
    foot: string;
  };
  /** The days a reminder is sent on, counted from the day a payment is due. */
  reminders: {
    id: string;
    title: string;
    how: string;
    marks: readonly { at: number; label: string; note?: string }[];
  };
  rules: readonly Rule[];
}

export const PAYMENT: PaymentContent = {
  title: "Thanh toán",
  seoTitle: "Thanh toán bằng chuyển khoản theo hợp đồng",
  description:
    "Thanh toán bằng chuyển khoản theo các đợt của hợp đồng: khi ký, trước và sau khi giao hàng. Nhắc hạn, khoản phí, hóa đơn điện tử GTGT, hoàn tiền.",
  updated: "2026-12-24",
  summary:
    "Hợp đồng ghi số đợt thanh toán và số tiền từng đợt. Khách hàng chuyển khoản; chúng tôi không thu tiền khi giao hàng.",
  key: {
    id: "cac-dot",
    name: "Phiếu thanh toán mẫu của một đơn hàng",
    says: "Hợp đồng có một, hai hoặc cả ba phần, cộng lại là tổng giá trị đơn hàng, đã gồm thuế GTGT. Bấm vào một phần để xé hoặc ghép lại.",
    sample: "Mẫu",
    payer: "Người thanh toán",
    anybody: "Tên doanh nghiệp",
    items: [
      {
        moment: "Khi ký hợp đồng",
        due: `${FACTS.signingInstallmentDays} ngày kể\u00a0từ\u00a0ngày\u00a0ký`,
        note: "Mức mặc định, hợp đồng có thể ghi khác.",
        once: "Khi nhận đủ tiền, chúng tôi",
        sets: "xác nhận đơn hàng",
      },
      {
        moment: "Trước khi giao hàng",
        due: "Khi hàng\u00a0đã sẵn\u00a0sàng",
        note: "Theo từng đợt giao hàng, hoặc cả đơn hàng.",
        once: "Chỉ khi nhận đủ tiền,",
        sets: "hàng mới rời kho",
      },
      {
        moment: "Sau khi giao hàng",
        due: "Theo số ngày ghi trong hợp đồng",
        note: "Tính từ ngày giao hàng.",
        once: "Chỉ khi bộ phận kế toán",
        sets: "duyệt công nợ",
        href: "#han-muc",
      },
    ],
  },
  transfer: {
    id: "chuyen-khoan",
    title: "Nội dung chuyển khoản",
    where:
      "Khách hàng sao chép nội dung này tại [trang đơn hàng](/account/orders), hoặc quét mã\u00a0VietQR nếu\u00a0có.",
    sample: "Mẫu",
    parts: [
      { name: "Số hợp đồng", written: "HD-20261108-000007-1" },
      { name: "Mã đợt", written: "DOT1" },
    ],
    results: [
      {
        when: "Đúng nội dung và số tiền",
        then: "Được ghi nhận khi ngân hàng báo có.",
      },
      { when: "Trường hợp khác", then: "Bộ phận kế toán đối chiếu." },
    ],
    foot: "Phí chuyển tiền do khách hàng chịu. Đồng tiền thanh toán là Việt Nam Đồng.",
  },
  reminders: {
    id: "nhac-han",
    title: "Nhắc hạn thanh toán",
    how: "Qua email và thông báo trong tài khoản.",
    marks: [
      { at: -3, label: "Nhắc trước hạn", note: "Với khoản có thời\u00a0hạn dài hơn 3 ngày." },
      { at: 0, label: "Nhắc vào\nngày đến hạn" },
      {
        at: 1,
        label: "Nhắc quá hạn",
        note: "Khi khách hàng chậm thanh toán, chúng tôi có quyền tạm ngừng giao hàng.\nTiền lãi chậm trả tính theo hợp đồng.",
      },
      { at: 7, label: "Nhắc lần cuối" },
    ],
  },
  rules: [
    {
      id: "han-muc",
      title: "Hạn mức công nợ",
      text: "Bộ phận kế toán duyệt hạn mức theo đề nghị khách hàng gửi [trong tài khoản](/account), hoặc duyệt riêng từng hợp đồng. Nếu hạn mức không được duyệt, hợp đồng có khoản thanh toán sau khi giao hàng được hủy và chúng tôi hoàn lại toàn bộ số tiền đã nhận.",
    },
    {
      id: "khoan-phi",
      title: "Khoản phí phát sinh",
      text: `Mỗi khoản phí đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày được ghi nhận. Các khoản này gồm [phí hủy đơn hàng](/huy-don#phi-huy), [phụ phí đổi địa điểm giao hàng](/giao-hang#doi-dia-chi) và [phí giao lại](/giao-hang#giao-khong-thanh).`,
    },
    {
      id: "hoa-don",
      title: "Hóa đơn",
      text: "Mỗi lần giao hàng thành công có một hóa đơn điện tử GTGT, lập theo số lượng thực giao, gửi qua email và lưu trong tài khoản. Hóa\u00a0đơn đã phát hành không hủy được, chỉ được điều chỉnh hoặc thay thế.",
    },
    {
      id: "hoan-tien",
      title: "Hoàn tiền",
      text: "Khoản hoàn phát sinh khi hủy đơn hàng, trả hàng hoặc giao thiếu. Khách hàng nhận chuyển khoản hoặc cấn trừ vào đơn hàng khác; khi không chọn, tiền được chuyển vào tài khoản ngân hàng trong hồ sơ của khách hàng.",
    },
  ],
};
