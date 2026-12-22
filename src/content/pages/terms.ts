import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const TERMS: ReadingPageContent = {
  title: "Điều khoản giao dịch",
  description:
    "Quyền và nghĩa vụ của hai bên: hình thành giao dịch, ký điện tử, các mốc thời gian, điều khoản mặc định trong hợp đồng, giải quyết tranh chấp.",
  updated: "2026-12-22",
  summary: [
    "Các mức ở trang này là mức mặc định. Trường hợp hợp đồng có quy định khác, áp dụng theo hợp đồng.",
  ],
  key: {
    id: "dieu-khoan-in-san",
    title: "Điều khoản mặc định trong hợp đồng",
    items: [
      {
        label: "Dung sai số lượng",
        value: `±${FACTS.tolerancePercent}%`,
        note: "Chênh lệch cho phép so với số lượng đặt. Khi giao thiếu, tính trên số thùng của lần giao hàng đó. Xem [Giao thiếu thùng](/tra-hang-khieu-nai#giao-thieu).",
      },
      {
        label: "Bảo hành chất lượng in",
        value: `${FACTS.warrantyMonths} tháng`,
        note: "Kể từ ngày giao hàng. Xem [Bảo hành chất lượng in](/tra-hang-khieu-nai#bao-hanh).",
      },
      {
        label: "In mẫu miễn phí",
        value: `${FACTS.freeSampleRounds} lần`,
        note: "Cho mỗi mặt hàng. Xem [Duyệt mẫu in](/mau-in-thu).",
      },
      {
        label: "Phạt vi phạm",
        value: `${FACTS.penaltyPercent}%`,
        note: "Tính trên giá trị phần nghĩa vụ bị vi phạm. Bên vi phạm còn phải bồi thường thiệt hại thực tế, trực tiếp.",
      },
    ],
  },
  sections: [
    { id: "ben-ban", title: "Bên bán", slot: "seller" },
    {
      id: "ben-mua",
      title: "Bên mua",
      point: "Chúng tôi cung cấp cho khách hàng doanh nghiệp có mã số thuế và không bán lẻ.",
      blocks: [
        {
          kind: "p",
          text: "Nhân viên kinh doanh mở tài khoản cho khách hàng sau khi tiếp nhận [yêu cầu mở tài khoản](/mo-tai-khoan).",
        },
      ],
    },
    {
      id: "hinh-thanh",
      title: "Hình thành giao dịch",
      point:
        "Hợp đồng được lập sau khi khách hàng chấp nhận báo giá và có hiệu lực khi hai bên đã ký.",
      blocks: [
        {
          kind: "handover",
          steps: [
            { who: "company", by: "Nhân viên kinh doanh", title: "Gửi báo giá" },
            { who: "customer", title: "Chấp nhận báo giá" },
            {
              who: "company",
              by: "Nhân viên kinh doanh",
              title: "Lập và gửi hợp đồng",
              text: "Hợp đồng được lập riêng cho từng đơn hàng.",
            },
            { who: "customer", title: "Ký trước" },
            { who: "company", title: "Ký sau" },
          ],
        },
        {
          kind: "p",
          text: "Hợp đồng đã ký được lưu tại trang đơn hàng. Mã QR trên trang chứng nhận ký điện tử mở [trang xác minh](/quy-trinh-dat-hang#xac-minh) của hợp đồng.",
        },
      ],
    },
    {
      id: "ky-dien-tu",
      title: "Ký điện tử",
      point: "Khách hàng ký bằng mã xác thực (OTP) gửi qua email, hoặc tải lên bản đã ký.",
      blocks: [
        {
          kind: "choices",
          joint: "hoặc",
          items: [
            {
              title: "Mã xác thực (OTP) gửi qua email",
              figure: `${FACTS.otpMinutes} phút`,
              text: `Mã có hiệu lực trong ${FACTS.otpMinutes} phút. Sau ${FACTS.otpTries} lần nhập sai, mã hết hiệu lực.`,
            },
            {
              title: "Tải lên bản đã ký",
              figure: "PDF, bản quét",
              text: "Bản PDF đã ký số, hoặc bản quét có chữ ký tay.",
            },
          ],
        },
        {
          kind: "p",
          text: "Khi khách hàng ký, hệ thống lưu làm bằng chứng họ tên, chức danh, sự đồng ý của người ký, địa chỉ IP, trình duyệt và mã băm của tệp hợp đồng.",
        },
      ],
    },
    {
      id: "moc-thoi-gian",
      title: "Các mốc thời gian",
      ground: true,
      point: `Mặc định, khách hàng có ${FACTS.signDays} ngày để ký hợp đồng và ${FACTS.returnWindowDays} ngày để khiếu nại sau mỗi đợt giao hàng.`,
      blocks: [
        {
          kind: "days",
          items: [
            {
              days: FACTS.quoteValidityDays,
              label: "Hiệu lực báo giá",
              note: "Áp dụng cho báo giá lập theo yêu cầu của khách hàng, trừ khi báo giá ghi thời hạn khác.",
            },
            {
              days: FACTS.signDays,
              label: "Ký hợp đồng",
              note: "Kể từ ngày gửi hợp đồng. Quá thời hạn, hợp đồng không tự hủy; khách hàng ký được sau khi nhân viên kinh doanh gia hạn.",
            },
            {
              days: FACTS.signingInstallmentDays,
              label: "Thanh toán khi ký hợp đồng",
              note: "Kể từ ngày ký hợp đồng.",
            },
            {
              days: FACTS.returnWindowDays,
              label: "Khiếu nại số lượng, chất lượng",
              note: "Kể từ ngày giao của từng đợt giao hàng.",
            },
            {
              days: FACTS.failedDeliveryReplyDays,
              label: "Trả lời khi giao hàng không thành công",
            },
            {
              days: FACTS.feeDueDays,
              label: "Thanh toán khoản phí phát sinh",
              note: "Kể từ ngày khoản phí được ghi nhận.",
            },
          ],
        },
      ],
    },
    {
      id: "cham-tra",
      title: "Chậm thanh toán và bất khả kháng",
      point: "Chúng tôi có quyền yêu cầu khách hàng trả tiền lãi trên số tiền chậm trả.",
      blocks: [
        {
          kind: "p",
          text: "Tiền lãi tính theo thời gian chậm trả và lãi suất nợ quá hạn trung bình trên thị trường tại thời điểm thanh toán.",
        },
        {
          kind: "p",
          text: `Bên gặp sự kiện bất khả kháng thông báo bằng văn bản cho bên kia trong thời hạn ${FACTS.forceMajeureNoticeDays} ngày kể từ ngày sự kiện xảy ra và áp dụng các biện pháp hợp lý để hạn chế thiệt hại.`,
        },
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế của khách hàng",
      point: "Khách hàng chịu trách nhiệm về thiết kế giao cho chúng tôi in.",
      blocks: [
        {
          kind: "p",
          text: "Trách nhiệm này bao gồm nội dung, hình ảnh, nhãn hiệu và quyền sở hữu trí tuệ đối với thiết kế.",
        },
        {
          kind: "p",
          text: "Sản xuất hàng loạt được thực hiện sau khi khách hàng duyệt [mẫu in](/mau-in-thu). Bước in mẫu có thể được bỏ qua khi in lại mẫu đã sản xuất.",
        },
      ],
    },
    {
      id: "tom-tat",
      title: "Thanh toán, giao hàng, trả hàng, hủy đơn hàng",
      point: "Xem quy định chi tiết tại bốn trang sau.",
      blocks: [
        {
          kind: "register",
          rows: [
            {
              term: "Thanh toán",
              href: "/thanh-toan",
              text: "Khách hàng chuyển khoản theo các đợt thanh toán ghi trong hợp đồng.",
            },
            {
              term: "Giao hàng",
              href: "/giao-hang",
              text: "Hàng được giao bằng xe của công ty theo từng đợt giao hàng; đơn giá đã gồm vận chuyển, chưa gồm thuế GTGT.",
            },
            {
              term: "Trả hàng",
              href: "/tra-hang-khieu-nai",
              text: "Chúng tôi nhận trả hàng khi hàng in sai, hư hỏng hoặc giao sai.",
            },
            {
              term: "Hủy đơn hàng",
              href: "/huy-don",
              text: "Khách hàng không phải trả phí khi hủy trước khi sản xuất hàng loạt.",
            },
          ],
        },
      ],
    },
    {
      id: "tranh-chap",
      title: "Giải quyết tranh chấp",
      point:
        "Mọi tranh chấp phát sinh từ hợp đồng trước hết được hai bên giải quyết bằng thương lượng.",
      figure: `${FACTS.disputeTalkDays} ngày`,
      blocks: [
        {
          kind: "p",
          text: `Nếu thương lượng không thành trong thời hạn ${FACTS.disputeTalkDays} ngày kể từ ngày một bên thông báo bằng văn bản về tranh chấp, mỗi bên có quyền yêu cầu Tòa án nhân dân có thẩm quyền giải quyết theo quy định của pháp luật Việt Nam.`,
        },
      ],
    },
  ],
  related: [
    { href: "/bao-mat", label: "Bảo vệ dữ liệu cá nhân" },
    { href: "/thanh-toan", label: "Thanh toán" },
  ],
};
