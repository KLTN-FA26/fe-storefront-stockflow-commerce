import type { ReadingPageContent } from "../types";

/** The opening says the first stage of `key` as a sum of money, and what comes back. */
export const CANCELLATION_OPENING = {
  fee: "0 đồng",
  refund: "Bạn được hoàn toàn bộ số đã trả.",
} as const;

export const CANCELLATION: ReadingPageContent = {
  title: "Huỷ đơn",
  description:
    "Yêu cầu huỷ trước khi in hàng loạt được hoàn toàn bộ, không phí. Sau đó chỉ huỷ khi công ty đồng ý, có thể có phí. Không huỷ được khi xe đầu tiên đã nhận hàng.",
  updated: "2026-12-22",
  summary: [
    "Trước khi in hàng loạt, bạn huỷ được và được hoàn toàn bộ. Sau đó đơn chỉ huỷ khi công ty đồng ý.",
  ],
  key: {
    id: "tung-giai-doan",
    title: "Huỷ ở từng giai đoạn",
    inOrder: true,
    items: [
      {
        label: "Đã ký, chưa in hàng loạt",
        value: "Huỷ được, không phí",
        note: "Bạn gửi yêu cầu, Sale xử lý. Hoàn toàn bộ số đã trả.",
      },
      {
        label: "In hàng loạt đã bắt đầu",
        value: "Khi công ty đồng ý",
        note: "Trừ [phí huỷ](#phi-huy) đã thoả thuận, phần còn lại được hoàn.",
      },
      {
        label: "Xe đầu tiên chở hàng của đơn đã nhận hàng",
        value: "Không huỷ được",
        note: "Hàng lỗi xử lý theo [Trả hàng và khiếu nại](/tra-hang-khieu-nai).",
      },
    ],
    foot: "In hàng loạt bắt đầu khi lệnh in đầu tiên của đơn chuyển sang in.",
  },
  sections: [
    {
      id: "gui-yeu-cau",
      title: "Gửi yêu cầu huỷ",
      blocks: [
        {
          kind: "list",
          items: [
            "Bạn gửi yêu cầu ở trang đơn hàng trong tài khoản, chọn lý do: theo yêu cầu của bạn, đặt trùng, hoặc lý do khác (phải ghi chú).",
            "Mỗi đơn chỉ có một yêu cầu huỷ chờ xử lý tại một thời điểm.",
            "Nút gửi yêu cầu không còn khi kho đã đóng gói xong đơn; khi đó bạn chat với Sale.",
          ],
        },
      ],
    },
    {
      id: "phi-huy",
      title: "Phí huỷ",
      blocks: [
        {
          kind: "p",
          text: "Hai bên thoả thuận theo tỷ lệ phần trăm số tiền công ty đã nhận, hoặc một số tiền cụ thể, không vượt giá trị hợp đồng.",
        },
        {
          kind: "p",
          text: "Phí được trừ vào số bạn đã trả; phần thừa được hoàn. Nếu số đã trả chưa đủ phí, phần thiếu thành một khoản phí của hợp đồng, đến hạn sau 3 ngày.",
        },
      ],
    },
    {
      id: "sau-khi-huy",
      title: "Sau khi huỷ",
      blocks: [
        {
          kind: "p",
          text: "Đơn huỷ trước khi ký thì hợp đồng huỷ theo. Đơn huỷ sau khi ký thì hợp đồng được thanh lý khi tiền đã quyết toán xong. Tiền hoàn được chuyển khoản, hoặc giữ làm khoản trừ nếu bạn chọn; xem [Hoàn tiền](/thanh-toan#hoan-tien).",
        },
      ],
    },
  ],
  related: [
    { href: "/thanh-toan", label: "Thanh toán" },
    { href: "/tra-hang-khieu-nai", label: "Trả hàng và khiếu nại" },
  ],
};
