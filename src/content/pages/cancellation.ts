import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The opening says the first stage of `key` as a sum of money, and what comes back. */
export const CANCELLATION_OPENING = {
  fee: "0 đồng",
  refund: "Hoàn lại toàn bộ số tiền đã thanh toán.",
} as const;

/** Where the money paid goes, in the two cases there are. Lengths are an illustration, not anybody's figures. */
export const CANCELLATION_FEE = {
  note: "Hình minh họa",
  paid: "Đã thanh toán",
  fee: "Phí hủy",
  cases: [
    { title: "Đã thanh toán nhiều hơn phí hủy", paid: 80, fee: 30, rest: "Hoàn lại" },
    {
      title: "Đã thanh toán ít hơn phí hủy",
      paid: 18,
      fee: 30,
      rest: `Khoản phí theo thỏa thuận hủy, đến hạn sau ${FACTS.feeDueDays} ngày`,
    },
  ],
} as const;

export const CANCELLATION: ReadingPageContent = {
  title: "Hủy đơn hàng",
  description:
    "Hủy trước khi sản xuất hàng loạt: không tính phí, hoàn lại toàn bộ số tiền đã thanh toán. Sau đó, việc hủy cần có sự đồng ý của chúng tôi và có thể phát sinh phí.",
  updated: "2026-12-22",
  summary: [
    "Trước khi sản xuất hàng loạt, khách hàng được hủy đơn hàng và được hoàn lại toàn bộ số tiền đã thanh toán. Sau đó, việc hủy cần có sự đồng ý của chúng tôi.",
  ],
  key: {
    id: "tung-giai-doan",
    title: "Quy định hủy theo giai đoạn",
    inOrder: true,
    items: [
      {
        label: "Đã ký, chưa sản xuất hàng loạt",
        value: "Được hủy, không tính phí",
        note: "Khách hàng gửi yêu cầu, nhân viên kinh doanh xử lý. Toàn bộ số tiền đã thanh toán được hoàn lại.",
      },
      {
        label: "Đã bắt đầu sản xuất hàng loạt",
        value: "Khi chúng tôi đồng ý",
        note: "Hai bên thỏa thuận [phí hủy](#phi-huy); phần tiền còn lại được hoàn.",
      },
      {
        label: "Xe đầu tiên của đơn hàng đã rời kho",
        value: "Không hủy được",
        note: "Hàng lỗi được xử lý theo [Trả hàng và khiếu nại](/tra-hang-khieu-nai).",
      },
    ],
    foot: "Sản xuất hàng loạt bắt đầu khi lệnh sản xuất đầu tiên của đơn hàng được đưa vào in.",
  },
  sections: [
    {
      id: "gui-yeu-cau",
      title: "Gửi yêu cầu hủy",
      point: "Khách hàng gửi yêu cầu tại trang đơn hàng trong tài khoản và chọn lý do.",
      blocks: [
        {
          kind: "sheet",
          sheet: {
            title: "Yêu cầu hủy đơn hàng",
            options: {
              label: "Lý do",
              round: true,
              items: ["Theo yêu cầu của khách hàng", "Đặt trùng", "Lý do khác (cần ghi chú)"],
            },
          },
        },
        {
          kind: "p",
          text: "Mỗi đơn hàng chỉ có một yêu cầu hủy chờ xử lý tại một thời điểm.",
        },
        {
          kind: "p",
          text: "Khách hàng gửi được yêu cầu đến khi xe đầu tiên của đơn hàng rời kho.",
        },
      ],
    },
    {
      id: "phi-huy",
      title: "Phí hủy",
      ground: true,
      point: "Phí hủy được trừ vào số tiền khách hàng đã thanh toán.",
      blocks: [
        {
          kind: "p",
          text: "Hai bên thỏa thuận phí hủy theo tỷ lệ phần trăm số tiền chúng tôi đã nhận, hoặc theo một số tiền cụ thể, không vượt quá giá trị hợp đồng. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.",
        },
        { kind: "figure", name: "fee" },
      ],
    },
    {
      id: "sau-khi-huy",
      title: "Sau khi hủy",
      point: "Hủy trước khi ký thì hợp đồng được hủy; hủy sau khi ký thì hợp đồng được thanh lý.",
      blocks: [
        {
          kind: "choices",
          items: [
            { title: "Hủy trước khi ký", text: "Hợp đồng được hủy cùng đơn hàng." },
            {
              title: "Hủy sau khi ký",
              text: "Hợp đồng được thanh lý sau khi hai bên quyết toán xong.",
            },
          ],
        },
        {
          kind: "p",
          text: "Khách hàng nhận lại tiền bằng chuyển khoản, hoặc chọn cấn trừ vào khoản thanh toán của đơn hàng khác; xem [Hoàn tiền](/thanh-toan#hoan-tien).",
        },
      ],
    },
  ],
  related: [
    { href: "/thanh-toan", label: "Thanh toán" },
    { href: "/tra-hang-khieu-nai", label: "Trả hàng và khiếu nại" },
  ],
};
