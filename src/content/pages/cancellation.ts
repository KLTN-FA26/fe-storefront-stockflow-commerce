import type { ReadingPageContent } from "../types";

export const CANCELLATION: ReadingPageContent = {
  title: "Huỷ đơn",
  description:
    "Huỷ đơn trước khi in hàng loạt được hoàn toàn bộ, không phí. Sau đó việc huỷ do nhân viên quyết định, có thể có phí. Không huỷ được khi xe đầu tiên đã nhận hàng.",
  updated: "2026-12-22",
  summary: [
    "Trước khi in hàng loạt, bạn huỷ được và được hoàn toàn bộ số đã trả, không phí huỷ.",
    "Sau khi in hàng loạt bắt đầu, đơn chỉ huỷ khi công ty đồng ý, có thể kèm phí huỷ theo thỏa thuận. Khi xe đầu tiên chở hàng của đơn đã nhận hàng, đơn không huỷ được nữa.",
  ],
  sections: [
    {
      id: "tung-giai-doan",
      title: "Huỷ ở từng giai đoạn",
      blocks: [
        {
          kind: "table",
          caption: "Huỷ đơn theo giai đoạn",
          head: ["Giai đoạn", "Huỷ được không", "Tiền đã trả"],
          rows: [
            [
              "Đã ký, chưa in hàng loạt",
              "Có. Bạn gửi yêu cầu, Sale xử lý.",
              "Hoàn toàn bộ, không phí huỷ.",
            ],
            [
              "In hàng loạt đã bắt đầu",
              "Chỉ khi công ty đồng ý. Nhân viên quyết định.",
              "Trừ phí huỷ đã thỏa thuận, phần còn lại được hoàn.",
            ],
            [
              "Xe đầu tiên chở hàng của đơn đã nhận hàng",
              "Không.",
              "Hàng lỗi xử lý theo [Đổi trả và khiếu nại](/doi-tra-khieu-nai).",
            ],
          ],
        },
        {
          kind: "p",
          text: "In hàng loạt bắt đầu khi lệnh in đầu tiên của đơn chuyển sang in, sau khi [mẫu in](/mau-in-thu) đã được duyệt.",
        },
      ],
    },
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
          text: "Phí huỷ chỉ có khi in hàng loạt đã bắt đầu. Hai bên thỏa thuận theo tỷ lệ phần trăm số tiền công ty đã nhận, hoặc một số tiền cụ thể, không vượt giá trị hợp đồng.",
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
          kind: "list",
          items: [
            "Huỷ trước khi hợp đồng được ký: hợp đồng huỷ theo.",
            "Huỷ sau khi ký: hợp đồng được thanh lý khi tiền đã quyết toán xong.",
            "Tiền hoàn: bạn chọn nhận chuyển khoản hoặc giữ làm khoản trừ. Xem [Hoàn tiền](/thanh-toan#hoan-tien).",
          ],
        },
      ],
    },
  ],
  related: [
    { href: "/thanh-toan", label: "Thanh toán" },
    { href: "/doi-tra-khieu-nai", label: "Đổi trả và khiếu nại" },
  ],
};
