import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** What the truck of the opening carries on its side. */
export const DELIVERY_OPENING = {
  sign: { label: "Phí vận chuyển", value: "đã gồm trong đơn giá" },
} as const;

export const DELIVERY: ReadingPageContent = {
  title: "Giao hàng",
  description:
    "Mọi đơn giao bằng xe của công ty, nguyên chuyến, theo các đợt giao trong hợp đồng; giá đã gồm vận chuyển. Theo dõi xe, nhận hàng, đổi địa chỉ, giao không thành.",
  updated: "2026-12-22",
  summary: ["Mọi đơn giao bằng xe của công ty, nguyên chuyến, không gửi qua đơn vị chuyển phát."],
  key: {
    title: "Những điều chính",
    items: [
      {
        label: "Đơn giá gồm chuyến xe",
        value: "Đến địa điểm giao",
        note: "Theo lịch và số đợt giao đã thống nhất.",
      },
      {
        label: "Rủi ro với hàng",
        value: "Chuyển khi ký biên bản giao nhận",
        note: "Tính riêng cho từng đợt giao, cùng với quyền sở hữu.",
      },
      {
        label: "Giao không thành",
        value: `Trả lời trong ${FACTS.failedDeliveryReplyDays} ngày`,
        note: "Mức mặc định, theo hợp đồng. Xem [Giao không thành](#giao-khong-thanh).",
      },
    ],
  },
  sections: [
    {
      id: "cach-giao",
      title: "Cách giao",
      blocks: [
        {
          kind: "p",
          text: "Hợp đồng ghi địa điểm giao, người nhận và khoảng thời gian giao của từng đợt giao. Kho xếp hàng theo kế hoạch xe; mỗi chuyến có một xe và một tài xế của công ty.",
        },
      ],
    },
    {
      id: "theo-doi",
      title: "Theo dõi xe",
      blocks: [
        {
          kind: "p",
          text: "Trang đơn hàng trong tài khoản hiện từng chuyến xe: mã chuyến, biển số xe và kết quả giao. Giờ xe rời kho và giờ tới nơi hiện khi tài xế bấm bước đó trên ứng dụng. Chuyến giao thiếu ghi số thùng đã nhận và chưa nhận.",
        },
      ],
    },
    {
      id: "dieu-kien",
      title: "Điều kiện để xe nhận hàng",
      blocks: [
        {
          kind: "p",
          text: "Hàng của một đợt giao chỉ lên xe khi đã trả đủ khoản thanh toán khi ký, các khoản không gắn với đợt giao nào, và các khoản trước giao của chính đợt giao đó. Sale có thể cho đợt giao đi trước khi trả các khoản trước giao của riêng nó, kèm lý do; các khoản khác vẫn phải trả trước, và số tiền phải trả không đổi.",
        },
      ],
    },
    {
      id: "nhan-hang",
      title: "Nhận hàng",
      blocks: [
        {
          kind: "list",
          items: [
            "Xe mang theo phiếu xuất kho, biên bản bàn giao vận chuyển và biên bản giao nhận hàng hoá của từng chuyến.",
            "Mỗi thùng có nhãn ghi mã hàng, tên hàng, số lượng và mã thùng để hai bên đếm.",
            "Khi nhận, bạn kiểm số lượng và quy cách tại chỗ. Thiếu hoặc sai quy cách thì ghi ngay trên biên bản giao nhận.",
            "Hai bên ký biên bản giao nhận của đợt giao đó. Biên bản là căn cứ lập hoá đơn và thanh toán.",
          ],
        },
      ],
    },
    {
      id: "luu-kho",
      title: "Giữ hàng tại kho",
      blocks: [
        {
          kind: "p",
          text: "Chúng tôi giữ hàng miễn phí đến hết khoảng thời gian giao của từng đợt giao. Bạn chậm nhận quá thời hạn đó thì hai bên thoả thuận phí lưu kho bằng phụ lục.",
        },
      ],
    },
    {
      id: "doi-dia-chi",
      title: "Đổi địa chỉ giao",
      blocks: [
        {
          kind: "list",
          items: [
            "Sau khi ký, bạn báo Sale. Sale đổi kèm ghi chú và chứng từ; thay đổi có hiệu lực ngay và được ghi vào phụ lục hợp đồng.",
            `Nếu việc đổi làm tốn thêm chi phí, kế toán ghi phụ phí; khoản này đến hạn sau ${FACTS.feeDueDays} ngày và lên hoá đơn kế tiếp.`,
            "Không đổi được khi hợp đồng đã gửi đang chờ ký, và khi xe đầu tiên chở hàng của đơn đã nhận hàng.",
          ],
        },
      ],
    },
    {
      id: "giao-khong-thanh",
      title: "Giao không thành",
      blocks: [
        {
          kind: "p",
          text: "Sale ghi nhận lỗi thuộc bên nào rồi chọn một hướng. Giao lại (chuyến riêng, cùng đợt giao sau, hoặc tới địa chỉ mới) chỉ chọn được khi hàng đã về kho. Giữ hàng chờ bạn và chấm dứt phần hợp đồng chưa thực hiện chỉ dùng khi lỗi do phía bạn. Bạn xem quyết định ở trang đơn hàng và trao đổi với Sale qua chat.",
        },
        {
          kind: "table",
          caption: "Giao không thành vì lý do từ phía bạn",
          head: ["Việc", "Quy định"],
          rows: [
            ["Lý do từ phía bạn", "Vắng mặt, từ chối nhận hàng, hoặc cung cấp sai địa chỉ nhận."],
            [
              "Chi phí",
              `Khi giao lại do lỗi của bạn và hợp đồng có điều khoản phí giao lại, kế toán ghi một khoản phí giao lại, đến hạn sau ${FACTS.feeDueDays} ngày. Chấm dứt phần hợp đồng không thu phí chở hàng về.`,
            ],
            [
              "Thời hạn trả lời",
              `${FACTS.failedDeliveryReplyDays} ngày (mặc định, theo hợp đồng) để chọn giao lại hay huỷ phần chưa thực hiện. Quá hạn, chúng tôi có quyền thông báo chấm dứt phần đó.`,
            ],
          ],
        },
        {
          kind: "p",
          text: "Khi chấm dứt phần hợp đồng chưa thực hiện, phí huỷ theo [Huỷ đơn](/huy-don).",
        },
      ],
    },
    {
      id: "giao-thieu",
      title: "Giao thiếu thùng",
      blocks: [
        {
          kind: "p",
          text: "Phần thiếu được giao bù hoặc bớt khỏi hợp đồng, tuỳ số thùng. Mức cụ thể ở trang [Trả hàng và khiếu nại](/tra-hang-khieu-nai#giao-thieu).",
        },
      ],
    },
  ],
  related: [
    { href: "/tra-hang-khieu-nai", label: "Trả hàng và khiếu nại" },
    { href: "/thanh-toan", label: "Thanh toán" },
  ],
};
