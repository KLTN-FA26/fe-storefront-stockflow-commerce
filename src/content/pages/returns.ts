import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** The opening: the deadline to report a fault, counted in days, and what it depends on. */
export const RETURN_OPENING = {
  lead: "Hàng in theo thiết kế riêng được trả khi có lỗi. Báo lỗi kèm ảnh trong thời hạn này.",
  label: "ngày kể từ ngày giao",
  notes: [
    `Tính trọn ngày thứ ${FACTS.returnWindowDays}, giờ Việt Nam. Hợp đồng có thể ghi thời hạn khác.`,
    "Quá hạn báo lỗi, hàng của đợt giao đó được coi là đã chấp nhận.",
  ],
  action: { href: "/account/returns", label: "Gửi yêu cầu trả hàng" },
} as const;

export interface ReturnFault {
  code: "MISPRINT" | "DAMAGED" | "WRONG_ITEM" | "MISSING";
  name: string;
  /** Where the page says more about it. */
  href?: string;
}

export const RETURN_FAULTS = {
  title: "Lỗi nào được trả",
  note: "Không trả vì đổi ý.",
  items: [
    { code: "MISPRINT", name: "In sai" },
    { code: "DAMAGED", name: "Hư hỏng" },
    { code: "WRONG_ITEM", name: "Giao sai" },
    { code: "MISSING", name: "Giao thiếu", href: "#giao-thieu" },
  ] as const satisfies readonly ReturnFault[],
} as const;

export const SHORTFALL = {
  example: (cartons: number, missing: number) =>
    `Ví dụ một lần giao ${cartons} thùng: thiếu ${missing} thùng là đúng mức dung sai ${FACTS.tolerancePercent}%.`,
} as const;

export const RETURNS: ReadingPageContent = {
  title: "Trả hàng và khiếu nại",
  description:
    "Hàng in theo thiết kế được trả khi có lỗi: in sai, hư hỏng, giao sai hoặc giao thiếu. Báo trong 7 ngày kể từ ngày giao, kèm ảnh. Tiền được hoàn, không đổi hàng.",
  updated: "2026-12-22",
  summary: [
    "Hàng in theo thiết kế riêng được trả khi có lỗi: in sai, hư hỏng, giao sai hoặc giao thiếu. Không trả vì đổi ý.",
  ],
  key: {
    title: "Khi gửi yêu cầu trả hàng",
    items: [
      {
        label: "Ảnh kèm theo",
        value: `1 đến ${FACTS.returnPhotosMax} ảnh`,
        note: "Với giao thiếu là ảnh biên bản giao nhận có ghi số thiếu.",
      },
      {
        label: "Gửi hàng về",
        value: `Trong ${FACTS.returnShipDays} ngày`,
        note: "Tính từ khi yêu cầu được duyệt.",
      },
      {
        label: "Kết quả",
        value: "Hoàn tiền",
        note: "Không đổi hàng khác.",
      },
    ],
  },
  sections: [
    {
      id: "cac-buoc",
      title: "Các bước",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            "Bạn gửi yêu cầu trả hàng kèm ảnh ở mục [Trả hàng](/account/returns).",
            "Sale xem ảnh, duyệt hoặc từ chối. Hàng được duyệt luôn phải gửi về.",
            "Bạn gửi hàng về; kho nhận vào khu cách ly để kiểm, không nhập thẳng vào hàng bán.",
            "Sale đề xuất số tiền hoàn theo từng mặt hàng, một người thứ hai duyệt.",
            "Tiền hoàn bằng chuyển khoản, hoặc giữ làm khoản trừ nếu bạn chọn. Xem [Hoàn tiền](/thanh-toan#hoan-tien).",
          ],
        },
      ],
    },
    {
      id: "giao-thieu",
      title: "Giao thiếu thùng",
      blocks: [
        {
          kind: "p",
          text: "Khi một lần giao thiếu thùng, trang đơn hàng và khung chat hiện thẻ “Giao thiếu”.",
        },
        {
          kind: "table",
          caption: "Xử lý khi giao thiếu thùng",
          head: ["Số thùng thiếu", "Xử lý"],
          rows: [
            [
              `Không quá mức dung sai của hợp đồng (mặc định ${FACTS.tolerancePercent}% số thùng của lần giao, làm tròn xuống)`,
              "Cách bớt được chọn sẵn và Sale thực hiện: phần thiếu được bớt khỏi hợp đồng, bạn chỉ trả số thùng thực nhận.",
            ],
            [
              "Nhiều hơn mức đó",
              `Sale chọn và thực hiện một trong ba cách: giao bù cùng đợt giao sau, giao bù chuyến riêng, hoặc bớt. Quá ${FACTS.shortfallChoiceDays} ngày (mặc định) chưa chọn thì cách bớt được chọn sẵn.`,
            ],
          ],
        },
        {
          kind: "p",
          text: "Phần bớt tính theo đơn giá của mặt hàng, đã gồm VAT, trừ vào các khoản thanh toán; phần đã trả thừa được hoàn hoặc giữ làm khoản trừ. Phần bớt không đảo lại được.",
        },
      ],
    },
    {
      id: "bao-hanh",
      title: "Bảo hành bản in",
      blocks: [
        {
          kind: "p",
          text: `Hợp đồng bảo hành bản in ${FACTS.warrantyMonths} tháng kể từ ngày giao (mặc định): không bong tróc, không lem mực khi dùng bình thường và bảo quản nơi khô ráo, tránh nắng trực tiếp.`,
        },
        {
          kind: "p",
          text: `Lỗi bảo hành phát hiện sau ${FACTS.returnWindowDays} ngày thì báo Sale qua chat; mục Trả hàng không nhận yêu cầu sau thời hạn trên.`,
        },
      ],
    },
    {
      id: "giao-khong-thanh",
      title: "Giao không thành",
      blocks: [
        {
          kind: "p",
          text: "Xe tới mà không giao được thì Sale chọn hướng xử lý, không cần gửi yêu cầu trả hàng. Xem [Giao không thành](/giao-hang#giao-khong-thanh).",
        },
      ],
    },
    {
      id: "khieu-nai",
      title: "Khiếu nại ở đâu",
      blocks: [
        {
          kind: "p",
          text: `Chat với Sale trong tài khoản, ${FACTS.chatDays}, ${FACTS.chatHours} giờ Việt Nam. Mục tiêu của chúng tôi: trả lời tin đầu trong ${FACTS.chatFirstReplyMinutes} phút làm việc và giải quyết trong ${FACTS.chatResolveWorkingDays} ngày làm việc.`,
        },
        {
          kind: "p",
          text: "Chưa có tài khoản: gửi [yêu cầu mở tài khoản](/mo-tai-khoan), hoặc dùng các kênh ở trang [Liên hệ](/lien-he).",
        },
      ],
    },
  ],
  related: [
    { href: "/giao-hang", label: "Giao hàng" },
    { href: "/huy-don", label: "Huỷ đơn" },
  ],
};
