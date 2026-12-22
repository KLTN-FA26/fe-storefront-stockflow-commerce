import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

/** What the opening says over the truck. */
export const DELIVERY_OPENING = {
  sign: { label: "Phí vận chuyển", value: "đã gồm trong đơn giá" },
} as const;

/** The delivery record, and what the receiver does at each place of it. */
export const DELIVERY_RECORD = {
  title: "Biên bản giao nhận hàng hóa",
  head: ["Mã hàng", "Tên hàng", "Số thùng", "Thực nhận"],
  missing: "Hàng thiếu, sai quy cách",
  signatures: ["Bên giao", "Bên nhận"],
  acts: [
    {
      title: "Kiểm đếm theo nhãn thùng",
      text: "Khách hàng kiểm tra số lượng và quy cách tại chỗ. Nhãn thùng ghi mã hàng, tên hàng, số lượng và mã thùng.",
    },
    {
      title: "Ghi phần thiếu hoặc sai",
      text: "Hai bên ghi hàng thiếu hoặc sai quy cách ngay trên biên bản giao nhận hàng hóa.",
    },
    {
      title: "Hai bên ký",
      text: "Khi hai bên ký, quyền sở hữu và rủi ro đối với hàng của đợt giao hàng đó chuyển sang khách hàng. Biên bản là căn cứ lập hóa đơn và thanh toán.",
    },
  ],
} as const;

export const DELIVERY: ReadingPageContent = {
  title: "Giao hàng",
  description:
    "Hàng được giao bằng xe của công ty, nguyên chuyến, theo các đợt giao hàng trong hợp đồng; đơn giá đã gồm vận chuyển. Theo dõi xe, nhận hàng, đổi địa điểm giao hàng.",
  updated: "2026-12-22",
  summary: [
    "Mọi đơn hàng được giao bằng xe của công ty, nguyên chuyến, không gửi qua đơn vị chuyển phát.",
  ],
  sections: [
    {
      id: "cach-giao",
      title: "Phương thức giao hàng",
      point: "Đơn giá đã gồm vận chuyển đến địa điểm giao hàng, chưa gồm thuế GTGT.",
      blocks: [
        {
          kind: "p",
          text: "Đơn giá áp dụng cho lịch và số đợt giao hàng đã thống nhất. Hợp đồng ghi địa điểm, người nhận và khoảng thời gian của từng đợt giao hàng. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.",
        },
        {
          kind: "p",
          text: "Bộ phận kho xếp hàng theo kế hoạch xe; mỗi chuyến có một xe và một tài xế của công ty.",
        },
      ],
    },
    {
      id: "theo-doi",
      title: "Theo dõi xe",
      point: "Khách hàng theo dõi từng chuyến xe tại trang đơn hàng trong tài khoản.",
      blocks: [
        {
          kind: "p",
          text: "Trang đơn hàng hiển thị mã chuyến, biển số xe và kết quả giao hàng. Giờ xe rời kho và giờ đến nơi hiển thị sau khi tài xế xác nhận trên ứng dụng. Nếu giao thiếu, trang ghi số thùng đã nhận và chưa nhận.",
        },
      ],
    },
    {
      id: "dieu-kien",
      title: "Điều kiện xuất hàng",
      point: "Hàng của một đợt giao hàng rời kho khi khách hàng đã thanh toán đủ:",
      blocks: [
        {
          kind: "checks",
          items: [
            "Đợt thanh toán khi ký hợp đồng",
            "Đợt thanh toán trước khi giao hàng, áp dụng cho cả đơn hàng",
            "Đợt thanh toán trước khi giao của chính đợt giao hàng đó",
          ],
        },
        {
          kind: "p",
          text: "Nhân viên kinh doanh có thể cho giao trước khi khách hàng thanh toán khoản của riêng đợt giao hàng đó, kèm lý do. Các khoản còn lại vẫn phải thanh toán trước; số tiền phải thanh toán không đổi.",
        },
      ],
    },
    {
      id: "nhan-hang",
      title: "Nhận hàng",
      ground: true,
      point: "Khách hàng kiểm tra hàng tại chỗ, ghi phần thiếu hoặc sai vào biên bản, rồi ký.",
      blocks: [
        { kind: "figure", name: "record" },
        {
          kind: "p",
          text: "Mỗi chuyến xe mang theo phiếu xuất kho, biên bản bàn giao vận chuyển và biên bản giao nhận hàng hóa.",
        },
      ],
    },
    {
      id: "luu-kho",
      title: "Lưu kho",
      point: "Chúng tôi lưu kho miễn phí đến hết khoảng thời gian giao hàng đã thống nhất.",
      blocks: [
        {
          kind: "p",
          text: "Khi khách hàng nhận hàng sau thời hạn này, hai bên thỏa thuận phí lưu kho bằng phụ lục hợp đồng.",
        },
      ],
    },
    {
      id: "doi-dia-chi",
      title: "Đổi địa điểm giao hàng",
      point: "Sau khi ký hợp đồng, khách hàng được đổi địa điểm trước khi xe đầu tiên rời kho.",
      blocks: [
        {
          kind: "stages",
          items: [
            {
              when: "Hợp đồng đã gửi, đang chờ ký",
              open: false,
              answer: "Không đổi được",
            },
            {
              when: "Sau khi ký hợp đồng",
              open: true,
              answer: "Đổi qua nhân viên kinh doanh",
              text: "Khách hàng xác nhận đồng ý; thay đổi được ghi trong phụ lục hợp đồng.",
            },
            {
              when: "Xe đầu tiên của đơn hàng đã rời kho",
              open: false,
              answer: "Không đổi được",
            },
          ],
        },
        {
          kind: "p",
          text: `Nếu thay đổi làm phát sinh chi phí, khách hàng thanh toán phụ phí theo phụ lục hợp đồng. Phụ phí đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày bộ phận kế toán ghi nhận và được đưa vào hóa đơn kế tiếp.`,
        },
      ],
    },
    {
      id: "giao-khong-thanh",
      title: "Giao hàng không thành công",
      point: "Nhân viên kinh doanh trao đổi với khách hàng rồi ghi nhận phương án.",
      blocks: [
        {
          kind: "p",
          text: `Lý do từ phía khách hàng gồm vắng mặt, từ chối nhận hàng hoặc cung cấp sai địa chỉ nhận hàng. Khi đó, chúng tôi gửi thông báo và khách hàng trả lời trong thời hạn ${FACTS.failedDeliveryReplyDays} ngày (mặc định): giao lại, hoặc hủy phần hợp đồng chưa thực hiện. Quá thời hạn mà khách hàng không trả lời, chúng tôi có quyền thông báo chấm dứt phần đó.`,
        },
        {
          kind: "choices",
          items: [
            {
              title: "Giao lại",
              text: "Giao bằng chuyến riêng hoặc cùng đợt giao hàng sau.",
              rows: [
                { label: "Điều kiện", text: "Hàng đã về kho." },
                {
                  label: "Chi phí",
                  text: `Khách hàng chịu phí giao lại nếu lý do từ phía khách hàng và hợp đồng có quy định phí này. Phí đến hạn sau ${FACTS.feeDueDays} ngày kể từ ngày được ghi nhận.`,
                },
              ],
            },
            {
              title: "Giữ hàng chờ khách hàng",
              rows: [{ label: "Điều kiện", text: "Lý do từ phía khách hàng." }],
            },
            {
              title: "Chấm dứt phần hợp đồng chưa thực hiện",
              rows: [
                { label: "Điều kiện", text: "Lý do từ phía khách hàng." },
                {
                  label: "Chi phí",
                  text: "Theo hợp đồng. Phí hủy: xem [Hủy đơn hàng](/huy-don#phi-huy).",
                },
              ],
            },
          ],
        },
        {
          kind: "p",
          text: "Khách hàng xem phương án đã ghi nhận tại trang đơn hàng.",
        },
      ],
    },
    {
      id: "giao-thieu",
      title: "Giao thiếu thùng",
      point: "Phần thiếu được giảm trừ hoặc giao bù, tùy số thùng thiếu.",
      blocks: [
        {
          kind: "p",
          text: "Mức áp dụng và thời hạn: xem [Trả hàng và khiếu nại](/tra-hang-khieu-nai#giao-thieu).",
        },
      ],
    },
  ],
  related: [
    { href: "/tra-hang-khieu-nai", label: "Trả hàng và khiếu nại" },
    { href: "/thanh-toan", label: "Thanh toán" },
  ],
};
