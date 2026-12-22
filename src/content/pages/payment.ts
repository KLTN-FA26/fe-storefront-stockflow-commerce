import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The slip of the opening: what runs along its top, over its three parts. */
export const PAYMENT_OPENING = {
  strip: ["Tổng giá trị đơn hàng, đã gồm thuế GTGT", "", "Khi có hạn mức công nợ"],
} as const;

/** One bank transfer as it is filled in, and what happens to it. */
export const TRANSFER = {
  title: "Lệnh chuyển khoản",
  account: "Số tài khoản, mã VietQR",
  accountFrom: "Hiển thị trên cổng khách hàng cho từng khoản thanh toán",
  content: "Nội dung chuyển khoản",
  parts: ["Số hợp đồng", "Mã khoản"],
  results: [
    {
      when: "Khớp đúng một khoản, số tiền không vượt số còn phải trả",
      then: "Hệ thống tự động ghi nhận.",
    },
    { when: "Trường hợp khác", then: "Bộ phận kế toán đối chiếu." },
  ],
} as const;

export const PAYMENT: ReadingPageContent = {
  title: "Thanh toán",
  description:
    "Thanh toán bằng chuyển khoản theo các đợt thanh toán của hợp đồng: khi ký, trước và sau khi giao hàng. Nhắc hạn, khoản phí, hóa đơn điện tử GTGT, hoàn tiền.",
  updated: "2026-12-22",
  summary: [
    "Khách hàng thanh toán bằng chuyển khoản ngân hàng, theo các đợt thanh toán ghi trong hợp đồng. Chúng tôi không thu tiền khi giao hàng.",
  ],
  key: {
    id: "cac-dot",
    title: "Các đợt thanh toán",
    inOrder: true,
    items: [
      {
        label: "Khi ký hợp đồng",
        value: `${FACTS.signingInstallmentDays} ngày kể từ ngày ký`,
        note: "Mức mặc định. Đơn hàng được xác nhận sau khi khoản này được thanh toán đủ.",
      },
      {
        label: "Trước khi giao hàng",
        value: "Trước khi hàng rời kho",
        note: "Tính theo từng đợt giao hàng. Hàng được giao sau khi khoản này được thanh toán đủ.",
      },
      {
        label: "Sau khi giao hàng",
        value: "Theo số ngày ghi trong hợp đồng",
        note: "Áp dụng khi bộ phận kế toán đã duyệt [hạn mức công nợ](#han-muc) của khách hàng, hoặc duyệt riêng hợp đồng đó.",
      },
    ],
    foot: "Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.",
  },
  sections: [
    {
      id: "chuyen-khoan",
      title: "Hướng dẫn chuyển khoản",
      point: "Khách hàng ghi đúng nội dung chuyển khoản hiển thị cho từng khoản thanh toán.",
      blocks: [
        { kind: "figure", name: "transfer" },
        {
          kind: "p",
          text: "Phí chuyển tiền do khách hàng chịu. Đồng tiền thanh toán là Việt Nam Đồng.",
        },
      ],
    },
    {
      id: "nhac-han",
      title: "Nhắc hạn và chậm thanh toán",
      ground: true,
      point: "Hệ thống gửi thông báo nhắc trước hạn, vào ngày đến hạn và khi quá hạn.",
      blocks: [
        {
          kind: "reminders",
          day: "Ngày đến hạn",
          marks: [
            { at: -3, label: "Trước hạn" },
            { at: 0, label: "Đến hạn" },
            { at: 1, label: "Quá hạn" },
            { at: 7, label: "Quá hạn" },
          ],
        },
        {
          kind: "p",
          text: "Thông báo trước hạn áp dụng cho khoản có thời hạn thanh toán dài hơn 3 ngày.",
        },
        {
          kind: "p",
          text: "Khi khách hàng chậm thanh toán khoản đã đến hạn, chúng tôi có quyền tạm ngừng giao hàng và yêu cầu trả tiền lãi trên số tiền chậm trả theo hợp đồng.",
        },
      ],
    },
    {
      id: "han-muc",
      title: "Hạn mức công nợ",
      point: "Bộ phận kế toán duyệt hạn mức công nợ theo đề nghị của khách hàng.",
      blocks: [
        {
          kind: "p",
          text: "Khách hàng gửi đề nghị trên cổng khách hàng, nhân viên kinh doanh cho ý kiến. Bộ phận kế toán duyệt mức không vượt quá mức đề nghị, hoặc từ chối kèm lý do.",
        },
        {
          kind: "p",
          text: "Khách hàng được rút lại đề nghị khi chưa có quyết định.",
        },
      ],
    },
    {
      id: "khoan-phi",
      title: "Khoản phí phát sinh",
      point: `Khoản phí phát sinh đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày được ghi nhận.`,
      blocks: [
        {
          kind: "p",
          text: "Phí hủy đơn hàng, phụ phí đổi địa điểm giao hàng và phí giao lại được ghi nhận thành từng khoản riêng. Trường hợp áp dụng: xem [Hủy đơn hàng](/huy-don#phi-huy) và [Giao hàng](/giao-hang#doi-dia-chi).",
        },
      ],
    },
    {
      id: "hoa-don",
      title: "Hóa đơn",
      point: "Chúng tôi lập một hóa đơn điện tử GTGT cho mỗi lần giao hàng thành công.",
      blocks: [
        {
          kind: "sheet",
          sheet: {
            title: "Hóa đơn điện tử GTGT",
            rows: [
              { label: "Số lượng", text: "Theo số lượng thực giao" },
              {
                label: "Ngày hóa đơn",
                text: "Ngày giao hàng, hoặc ngày phát hành nếu hóa đơn được phát hành sau ngày giao",
              },
              { label: "Nơi nhận", text: "Email nhận hóa đơn và cổng khách hàng" },
            ],
            foot: "Hóa đơn đã phát hành không hủy được, chỉ được điều chỉnh hoặc thay thế.",
          },
        },
      ],
    },
    {
      id: "hoan-tien",
      title: "Hoàn tiền",
      point:
        "Khách hàng chọn nhận chuyển khoản, hoặc cấn trừ vào khoản thanh toán của đơn hàng khác.",
      blocks: [
        {
          kind: "p",
          text: "Khoản phải hoàn có thể phát sinh khi hủy đơn hàng, trả hàng hoặc giảm trừ phần giao thiếu.",
        },
        {
          kind: "choices",
          joint: "hoặc",
          items: [
            {
              title: "Hoàn tiền bằng chuyển khoản",
              text: "Bộ phận kế toán chuyển vào tài khoản ngân hàng trong hồ sơ của khách hàng. Cách này được áp dụng khi khách hàng không chọn.",
            },
            {
              title: "Cấn trừ vào đơn hàng khác",
              text: "Số tiền được cấn trừ vào khoản thanh toán hoặc khoản phí của đơn hàng khác của khách hàng.",
            },
          ],
        },
      ],
    },
  ],
  related: [
    { href: "/huy-don", label: "Hủy đơn hàng" },
    { href: "/account/payments", label: "Thanh toán của tôi" },
  ],
};
