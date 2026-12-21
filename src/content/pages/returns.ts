import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const RETURNS: ReadingPageContent = {
  title: "Đổi trả và khiếu nại",
  description:
    "Hàng in theo thiết kế chỉ trả khi lỗi in hoặc lỗi sản xuất. Báo trong 7 ngày kể từ ngày giao, kèm ảnh. Giao thiếu thùng, bảo hành bản in, kênh khiếu nại.",
  updated: "2026-12-22",
  summary: [
    "Ly và túi in theo thiết kế riêng chỉ được trả khi lỗi in hoặc lỗi sản xuất, không trả vì đổi ý.",
    `Bạn báo trong ${FACTS.returnWindowDays} ngày kể từ ngày giao, hoặc thời hạn ghi trong hợp đồng, kèm ảnh, ở mục [Trả hàng](/account/returns) trong tài khoản. Giao thiếu thùng có cách xử lý riêng.`,
  ],
  sections: [
    {
      id: "thoi-han",
      title: "Thời hạn và điều kiện",
      blocks: [
        {
          kind: "table",
          caption: "Thời hạn và điều kiện trả hàng",
          head: ["Việc", "Quy định"],
          rows: [
            [
              "Báo lỗi",
              `Trong ${FACTS.returnWindowDays} ngày kể từ ngày giao, tính trọn ngày thứ ${FACTS.returnWindowDays} theo giờ Việt Nam; hợp đồng có thể ghi thời hạn khác. Quá hạn, hàng của đợt đó được coi là đã chấp nhận.`,
            ],
            [
              "Ảnh kèm theo",
              `Ít nhất 1 ảnh, tối đa ${FACTS.returnPhotosMax} ảnh. Với giao thiếu là ảnh biên bản giao nhận có ghi số thiếu.`,
            ],
            ["Gửi hàng về", `Trong ${FACTS.returnShipDays} ngày sau khi yêu cầu được duyệt.`],
            [
              "Bảo hành bản in",
              `${FACTS.warrantyMonths} tháng kể từ ngày giao (mặc định, theo hợp đồng): không bong tróc, không lem mực khi dùng bình thường và bảo quản nơi khô ráo, tránh nắng trực tiếp.`,
            ],
          ],
        },
      ],
    },
    {
      id: "cac-buoc",
      title: "Các bước",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            "Bạn gửi yêu cầu trả hàng kèm ảnh ở mục [Trả hàng](/account/returns).",
            "Sale xem ảnh và duyệt hoặc từ chối. Hàng được duyệt luôn phải gửi về.",
            "Bạn gửi hàng về; kho nhận hàng vào khu cách ly để kiểm, không nhập thẳng vào kho hàng bán.",
            "Sale đề xuất số tiền hoàn theo từng dòng hàng, một người thứ hai duyệt.",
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
              `Nhân viên Sale chọn và thực hiện một trong ba cách: giao bù cùng đợt sau, giao bù chuyến riêng, hoặc bớt. Quá ${FACTS.shortfallChoiceDays} ngày (mặc định) chưa chọn thì cách bớt được chọn sẵn.`,
            ],
          ],
        },
        {
          kind: "p",
          text: "Phần bớt tính theo đơn giá của dòng hàng, đã gồm VAT, trừ vào các đợt thanh toán; phần đã trả thừa được hoàn hoặc giữ làm khoản trừ. Phần bớt không đảo lại được.",
        },
      ],
    },
    {
      id: "giao-khong-thanh",
      title: "Giao không thành",
      blocks: [{ kind: "p", text: "Xem [Giao không thành](/giao-hang#giao-khong-thanh)." }],
    },
    {
      id: "khieu-nai",
      title: "Khiếu nại ở đâu",
      blocks: [
        {
          kind: "p",
          text: `Chat với nhân viên Sale trong tài khoản, ${FACTS.chatDays}, ${FACTS.chatHours} giờ Việt Nam. Mục tiêu của chúng tôi: trả lời tin đầu trong ${FACTS.chatFirstReplyMinutes} phút làm việc và giải quyết trong ${FACTS.chatResolveWorkingDays} ngày làm việc.`,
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
