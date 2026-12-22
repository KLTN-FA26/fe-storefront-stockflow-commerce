import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The slip of the opening: what runs along its top, over its three parts. */
export const PAYMENT_OPENING = {
  strip: ["Tổng giá trị đơn, đã gồm VAT", "", "Khi có hạn mức công nợ"],
} as const;

export const PAYMENT: ReadingPageContent = {
  title: "Thanh toán",
  description:
    "Trả bằng chuyển khoản theo các khoản thanh toán của hợp đồng: khi ký, trước giao, sau giao. Nhắc hạn, khoản phí, hoá đơn điện tử, hoàn tiền.",
  updated: "2026-12-22",
  summary: [
    "Bạn trả bằng chuyển khoản ngân hàng, theo các khoản thanh toán ghi trong hợp đồng đã ký. Không thu tiền khi giao hàng.",
  ],
  key: {
    id: "cac-dot",
    title: "Khi nào phải trả",
    inOrder: true,
    items: [
      {
        label: "Khoản khi ký",
        value: `${FACTS.signingInstallmentDays} ngày kể từ ngày ký`,
        note: "Mức mặc định. Trả đủ là điều kiện để đơn được xác nhận.",
      },
      {
        label: "Khoản trước giao",
        value: "Trước khi hàng lên xe",
        note: "Tính theo từng đợt giao. Chưa trả đủ thì hàng của đợt giao đó chưa đi.",
      },
      {
        label: "Khoản sau giao",
        value: "Theo số ngày ghi trong hợp đồng",
        note: "Chỉ dùng được khi kế toán đã duyệt [hạn mức công nợ](#han-muc) cho doanh nghiệp bạn, hoặc duyệt riêng hợp đồng đó.",
      },
    ],
    foot: "Tổng các khoản bằng tổng giá trị đơn đã gồm VAT. Số ngày và tỷ lệ mỗi khoản ghi trong hợp đồng.",
  },
  sections: [
    {
      id: "chuyen-khoan",
      title: "Chuyển khoản thế nào",
      blocks: [
        {
          kind: "list",
          items: [
            "Số tài khoản và mã VietQR của từng khoản hiện trong tài khoản của bạn.",
            "Ghi nội dung chuyển khoản đúng như tài khoản hiển thị cho khoản đó: số hợp đồng và mã khoản.",
            "Khi nội dung khớp đúng một khoản, tiền được ghi nhận tự động; không khớp thì kế toán đối chiếu.",
            "Phí chuyển tiền do bạn chịu. Đồng tiền thanh toán là Việt Nam Đồng.",
          ],
        },
      ],
    },
    {
      id: "nhac-han",
      title: "Nhắc hạn và chậm trả",
      blocks: [
        {
          kind: "p",
          text: "Hệ thống nhắc mỗi khoản còn nợ: 3 ngày trước hạn, đúng ngày hạn, một lần khi trễ 1 ngày và một lần khi trễ 7 ngày.",
        },
        {
          kind: "p",
          text: "Khi bạn chậm trả khoản đã đến hạn, chúng tôi có quyền tạm ngừng giao hàng và yêu cầu trả lãi trên số tiền chậm trả theo hợp đồng.",
        },
      ],
    },
    {
      id: "han-muc",
      title: "Hạn mức công nợ",
      blocks: [
        {
          kind: "p",
          text: "Bạn gửi đề nghị cấp hạn mức trong tài khoản. Sale ghi ý kiến, kế toán duyệt hoặc từ chối kèm lý do; mức duyệt không vượt mức bạn xin. Chưa có quyết định thì bạn rút lại được.",
        },
      ],
    },
    {
      id: "khoan-phi",
      title: "Khoản phí phát sinh",
      blocks: [
        {
          kind: "p",
          text: `Phí huỷ đơn, phụ phí đổi địa chỉ và phí giao lại được lập thành khoản riêng của hợp đồng, đến hạn sau ${FACTS.feeDueDays} ngày. Khi nào phát sinh: xem [Huỷ đơn](/huy-don#phi-huy) và [Giao hàng](/giao-hang#doi-dia-chi).`,
        },
      ],
    },
    {
      id: "hoa-don",
      title: "Hoá đơn",
      blocks: [
        {
          kind: "p",
          text: "Mỗi lần giao thành công có một hoá đơn VAT điện tử theo số lượng thực giao; ngày hoá đơn thường là ngày giao (hoá đơn phát hành sau ngày giao mang ngày phát hành). Hoá đơn gửi về email nhận hoá đơn và hiện trong tài khoản.",
        },
        {
          kind: "p",
          text: "Hoá đơn đã phát hành không huỷ được, chỉ điều chỉnh hoặc thay thế.",
        },
      ],
    },
    {
      id: "hoan-tien",
      title: "Hoàn tiền",
      blocks: [
        {
          kind: "p",
          text: "Tiền phải hoàn có thể đến từ huỷ đơn, trả hàng hay phần giao thiếu được bớt. Bạn chọn nhận lại bằng chuyển khoản, hoặc giữ làm khoản trừ cho khoản thanh toán khác; không chọn thì hoàn bằng chuyển khoản.",
        },
        {
          kind: "p",
          text: "Kế toán chuyển khoản về tài khoản ngân hàng trong hồ sơ doanh nghiệp. Số hoàn không vượt số còn phải hoàn của đơn.",
        },
      ],
    },
  ],
  related: [
    { href: "/huy-don", label: "Huỷ đơn" },
    { href: "/account/payments", label: "Thanh toán của tôi" },
  ],
};
