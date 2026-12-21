import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const PRINT_SAMPLES: ReadingPageContent = {
  title: "Mẫu in thử",
  description:
    "Trước khi in hàng loạt, xưởng in mẫu và điều phối sản xuất gửi ảnh, video lên tài khoản để bạn duyệt. Số vòng in mẫu miễn phí, cách duyệt, nhắc hạn.",
  updated: "2026-12-22",
  summary: [
    "Trước khi in hàng loạt, xưởng in mẫu và điều phối sản xuất gửi ảnh, video của từng mặt hàng lên tài khoản của bạn. Thường chỉ in hàng loạt sau khi bạn duyệt mọi mặt hàng của lệnh in; điều phối sản xuất có thể bỏ bước mẫu kèm lý do, ví dụ khi in lại mẫu đã sản xuất.",
    `Hợp đồng ghi số vòng in mẫu miễn phí, mặc định ${FACTS.freeSampleRounds} vòng.`,
  ],
  sections: [
    {
      id: "cac-buoc",
      title: "Các bước",
      blocks: [
        {
          kind: "table",
          caption: "Các bước duyệt mẫu in",
          head: ["Bước", "Ai làm", "Việc"],
          rows: [
            [
              "In mẫu",
              "Xưởng, điều phối sản xuất",
              "Xưởng in mẫu; điều phối sản xuất tải ảnh và video lên theo từng mặt hàng; nếu gửi mẫu thật, ghi ngày gửi.",
            ],
            [
              "Trả lời",
              "Bạn",
              "Duyệt, hoặc yêu cầu in lại kèm ghi chú (tối đa 500 ký tự). Trả lời từng mặt hàng, hoặc một lần cho cả vòng.",
            ],
            ["In lại", "Xưởng", "Mặt hàng bạn yêu cầu in lại có vòng mẫu mới."],
            [
              "In hàng loạt",
              "Xưởng",
              "Bắt đầu khi mọi mặt hàng của lệnh in đã được duyệt, hoặc khi bước mẫu được bỏ kèm lý do.",
            ],
          ],
        },
        {
          kind: "p",
          text: "Bạn xem và trả lời ở mục [Mẫu in](/my-designs/print-samples) trong tài khoản (cần đăng nhập).",
        },
      ],
    },
    {
      id: "mien-phi",
      title: "Số vòng miễn phí",
      blocks: [
        {
          kind: "list",
          items: [
            `Số vòng in mẫu miễn phí ghi trong hợp đồng, mặc định ${FACTS.freeSampleRounds} vòng; Sale có thể ghi số khác khi lập hợp đồng.`,
            "Vòng in lại vì xưởng in sai không tính vào số vòng miễn phí. Vòng in lại vì bạn đổi màu, vị trí hay chi tiết thì có tính.",
            "Vòng in mẫu tiếp theo do bạn đổi thiết kế sau khi hết số vòng miễn phí: hai bên thoả thuận chi phí trước khi in.",
          ],
        },
      ],
    },
    {
      id: "nhac",
      title: "Nhắc trả lời",
      blocks: [
        {
          kind: "p",
          text: `Vòng mẫu chờ bạn trả lời quá ${FACTS.sampleReminderDays} ngày, hệ thống nhắc bạn bằng thông báo trong tài khoản và email, mỗi vòng tối đa một lần mỗi ngày.`,
        },
      ],
    },
    {
      id: "sau-khi-duyet",
      title: "Sau khi duyệt",
      blocks: [
        {
          kind: "p",
          text: "Mẫu in đã duyệt là căn cứ nghiệm thu chất lượng của hợp đồng. Khi in hàng loạt đã bắt đầu, đơn chỉ huỷ khi công ty đồng ý và có thể có phí: xem [Huỷ đơn](/huy-don).",
        },
      ],
    },
  ],
  related: [
    { href: "/huong-dan-thiet-ke", label: "Gửi thiết kế" },
    { href: "/huy-don", label: "Huỷ đơn" },
  ],
};
