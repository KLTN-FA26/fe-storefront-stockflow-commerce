import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const TERMS: ReadingPageContent = {
  title: "Điều khoản giao dịch",
  description:
    "Quyền và nghĩa vụ hai bên bằng lời thường: giao dịch hình thành khi nào, ký điện tử, các mốc thời gian, điều khoản in sẵn trong hợp đồng, giải quyết tranh chấp.",
  updated: "2026-12-22",
  summary: [
    "Mỗi đơn áp dụng điều khoản ghi trong hợp đồng của đơn đó. Các con số ở trang này là mặc định.",
  ],
  key: {
    id: "dieu-khoan-in-san",
    title: "Điều khoản in sẵn trong hợp đồng",
    items: [
      {
        label: "Dung sai số lượng",
        value: `±${FACTS.tolerancePercent}%`,
        note: "Dùng để bớt phần giao thiếu nhỏ. Xem [Giao thiếu thùng](/tra-hang-khieu-nai#giao-thieu).",
      },
      {
        label: "Bảo hành chất lượng in",
        value: `${FACTS.warrantyMonths} tháng`,
        note: "Kể từ ngày giao.",
      },
      {
        label: "In mẫu miễn phí",
        value: `${FACTS.freeSampleRounds} vòng`,
        note: "Xem [Mẫu in thử](/mau-in-thu).",
      },
      {
        label: "Phạt vi phạm",
        value: `${FACTS.penaltyPercent}%`,
        note: "Giá trị phần nghĩa vụ bị vi phạm. Bên vi phạm còn bồi thường thiệt hại thực tế, trực tiếp.",
      },
    ],
  },
  sections: [
    { id: "ben-ban", title: "Bên bán", slot: "seller" },
    {
      id: "ben-mua",
      title: "Bên mua",
      blocks: [
        {
          kind: "p",
          text: "Doanh nghiệp có mã số thuế; chúng tôi không bán lẻ. Không có tự đăng ký: tài khoản do Sale mở sau khi bạn gửi [yêu cầu mở tài khoản](/mo-tai-khoan).",
        },
      ],
    },
    {
      id: "hinh-thanh",
      title: "Giao dịch hình thành khi nào",
      blocks: [
        {
          kind: "list",
          ordered: true,
          items: [
            "Sale gửi báo giá; bạn chấp nhận báo giá.",
            "Sale lập và gửi hợp đồng cho đơn đó.",
            "Bạn ký, rồi công ty ký. Bản đã ký của hai bên nằm ở trang đơn hàng; trang chứng thực có mã QR mở [trang xác minh](/quy-trinh-dat-hang#xac-minh) của hợp đồng.",
          ],
        },
      ],
    },
    {
      id: "ky-dien-tu",
      title: "Ký điện tử",
      blocks: [
        {
          kind: "list",
          items: [
            `Ký bằng mã một lần gửi về email: mã dùng trong ${FACTS.otpMinutes} phút, nhập sai ${FACTS.otpTries} lần thì mã hết hiệu lực.`,
            "Hoặc tải lên bản PDF đã ký số, hay bản quét có chữ ký tay.",
            "Khi ký, hệ thống lưu họ tên, chức danh người ký, sự đồng ý, địa chỉ IP, trình duyệt và mã băm của tệp hợp đồng làm bằng chứng.",
          ],
        },
      ],
    },
    {
      id: "moc-thoi-gian",
      title: "Các mốc thời gian",
      blocks: [
        {
          kind: "table",
          caption: "Các mốc thời gian mặc định",
          head: ["Việc", "Mặc định"],
          rows: [
            [
              "Hiệu lực báo giá lập từ yêu cầu",
              `${FACTS.quoteValidityDays} ngày, trừ khi Sale đổi`,
            ],
            [
              "Ngày cần ký hợp đồng",
              `${FACTS.signDays} ngày sau khi gửi. Quá ngày, hợp đồng không tự huỷ, nhưng bạn không ký được nữa cho tới khi Sale dời ngày`,
            ],
            ["Khoản thanh toán khi ký", `${FACTS.signingInstallmentDays} ngày kể từ ngày ký`],
            [
              "Khiếu nại số lượng, chất lượng",
              `${FACTS.returnWindowDays} ngày kể từ ngày giao của đợt giao đó`,
            ],
            ["Trả lời khi giao không thành", `${FACTS.failedDeliveryReplyDays} ngày`],
            ["Khoản phí phát sinh", `Đến hạn sau ${FACTS.feeDueDays} ngày`],
          ],
        },
      ],
    },
    {
      id: "cham-tra",
      title: "Chậm trả và bất khả kháng",
      blocks: [
        {
          kind: "p",
          text: "Khi bạn chậm thanh toán, chúng tôi có quyền yêu cầu trả lãi trên số tiền chậm trả theo lãi suất nợ quá hạn trung bình trên thị trường.",
        },
        {
          kind: "p",
          text: `Bên gặp sự kiện bất khả kháng thông báo bằng văn bản trong ${FACTS.forceMajeureNoticeDays} ngày kể từ ngày sự kiện xảy ra.`,
        },
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế của bạn",
      blocks: [
        {
          kind: "p",
          text: "Bạn chịu trách nhiệm về nội dung, hình ảnh, nhãn hiệu và quyền sở hữu trí tuệ của thiết kế giao cho chúng tôi in. Thường chỉ in hàng loạt sau khi bạn duyệt [mẫu in](/mau-in-thu); điều phối sản xuất có thể bỏ bước mẫu kèm lý do, ví dụ khi in lại mẫu đã sản xuất.",
        },
      ],
    },
    {
      id: "tom-tat",
      title: "Thanh toán, giao hàng, trả hàng, huỷ đơn",
      blocks: [
        {
          kind: "p",
          text: "Bạn chuyển khoản theo các khoản thanh toán của hợp đồng ([Thanh toán](/thanh-toan)). Hàng đi bằng xe của công ty, nguyên chuyến, theo từng đợt giao; giá đã gồm vận chuyển ([Giao hàng](/giao-hang)). Hàng chỉ được trả khi có lỗi ([Trả hàng và khiếu nại](/tra-hang-khieu-nai)). Yêu cầu huỷ trước khi in hàng loạt không mất phí ([Huỷ đơn](/huy-don)).",
        },
      ],
    },
    {
      id: "tranh-chap",
      title: "Giải quyết tranh chấp",
      blocks: [
        {
          kind: "p",
          text: `Hai bên thương lượng trước. Thương lượng không thành trong ${FACTS.disputeTalkDays} ngày kể từ khi một bên thông báo bằng văn bản thì tranh chấp được đưa ra Toà án nhân dân có thẩm quyền.`,
        },
      ],
    },
  ],
  related: [
    { href: "/bao-mat", label: "Bảo vệ dữ liệu cá nhân" },
    { href: "/thanh-toan", label: "Thanh toán" },
  ],
};
