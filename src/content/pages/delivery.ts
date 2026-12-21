import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const DELIVERY: ReadingPageContent = {
  title: "Giao hàng",
  description:
    "Mọi đơn giao bằng xe của công ty, nguyên chuyến, theo các đợt trong hợp đồng; giá đã gồm vận chuyển. Theo dõi xe, nhận hàng, đổi địa chỉ, giao không thành.",
  updated: "2026-12-22",
  summary: [
    "Mọi đơn giao bằng xe của công ty, nguyên chuyến, theo địa điểm và các đợt ghi trong hợp đồng. Chúng tôi không gửi qua đơn vị chuyển phát.",
    "Giá đã gồm vận chuyển. Mỗi đợt giao, hai bên ký biên bản giao nhận; rủi ro với hàng chuyển sang bạn từ lúc đó.",
  ],
  sections: [
    {
      id: "cach-giao",
      title: "Cách giao",
      blocks: [
        {
          kind: "list",
          items: [
            "Hợp đồng ghi địa điểm giao, người nhận và khoảng thời gian giao của từng đợt.",
            "Kho xếp hàng theo kế hoạch xe; mỗi chuyến được giao một xe và một tài xế của công ty.",
            "Đơn giá đã gồm chi phí vận chuyển đến địa điểm giao theo lịch và số đợt đã thống nhất.",
          ],
        },
      ],
    },
    {
      id: "theo-doi",
      title: "Theo dõi xe",
      blocks: [
        {
          kind: "p",
          text: "Trang đơn hàng trong tài khoản hiện từng chuyến xe: mã chuyến, biển số xe, giờ bàn giao, lúc xe rời kho, lúc xe tới nơi, và kết quả giao của từng lô hàng. Lô giao thiếu ghi số thùng đã nhận và chưa nhận.",
        },
      ],
    },
    {
      id: "dieu-kien",
      title: "Điều kiện để xe nhận hàng",
      blocks: [
        {
          kind: "p",
          text: "Hàng của một đợt chỉ lên xe khi các đợt thanh toán khi ký, và các đợt trước giao của đợt đó, đã trả đủ. Nhân viên Sale có thể cho một đợt giao trước khi trả, kèm lý do; khoản phải trả vẫn giữ nguyên.",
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
            "Xe mang theo phiếu xuất kho, biên bản bàn giao vận chuyển và biên bản giao nhận hàng hoá của từng lô.",
            "Mỗi thùng có nhãn ghi mã hàng, tên hàng, số lượng và mã thùng để hai bên đếm.",
            "Khi nhận, bạn kiểm số lượng và quy cách tại chỗ. Thiếu hoặc sai quy cách thì ghi ngay trên biên bản giao nhận.",
            "Quyền sở hữu và rủi ro với hàng chuyển sang bạn khi hai bên ký biên bản giao nhận của đợt đó. Biên bản là căn cứ lập hoá đơn và thanh toán.",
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
          text: "Chúng tôi giữ hàng miễn phí đến hết khoảng thời gian giao của từng đợt. Bạn chậm nhận quá thời hạn đó thì hai bên thỏa thuận phí lưu kho bằng phụ lục.",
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
            "Sau khi ký, bạn báo nhân viên Sale. Sale đổi kèm ghi chú và chứng từ; thay đổi có hiệu lực ngay và được ghi vào phụ lục hợp đồng.",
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
          text: "Nhân viên Sale ghi nhận lỗi thuộc bên nào rồi chọn một hướng: giao lại chuyến riêng, giao lại cùng đợt sau, giao tới địa chỉ mới, giữ hàng chờ bạn, hoặc chấm dứt phần hợp đồng chưa thực hiện. Bạn xem quyết định ở trang đơn hàng và trao đổi với Sale qua chat.",
        },
        {
          kind: "table",
          caption: "Giao không thành vì lý do từ phía bạn",
          head: ["Việc", "Quy định"],
          rows: [
            ["Lý do từ phía bạn", "Vắng mặt, từ chối nhận hàng, hoặc cung cấp sai địa chỉ nhận."],
            [
              "Chi phí",
              `Bạn chịu chi phí chở hàng về kho và chi phí giao lại, nếu hợp đồng có điều khoản này. Kế toán ghi khoản phí, đến hạn sau ${FACTS.feeDueDays} ngày.`,
            ],
            [
              "Thời hạn trả lời",
              `${FACTS.failedDeliveryReplyDays} ngày (mặc định, theo hợp đồng) để chọn giao lại hay huỷ phần chưa thực hiện. Quá hạn, chúng tôi có quyền thông báo chấm dứt phần đó.`,
            ],
          ],
        },
        {
          kind: "p",
          text: "Chấm dứt phần hợp đồng chưa thực hiện chỉ áp dụng khi lỗi do phía bạn. Phí huỷ khi đó theo [Huỷ đơn](/huy-don).",
        },
      ],
    },
    {
      id: "giao-thieu",
      title: "Giao thiếu thùng",
      blocks: [
        {
          kind: "p",
          text: "Xem [Giao thiếu thùng](/doi-tra-khieu-nai#giao-thieu).",
        },
      ],
    },
  ],
  related: [
    { href: "/doi-tra-khieu-nai", label: "Đổi trả và khiếu nại" },
    { href: "/thanh-toan", label: "Thanh toán" },
  ],
};
