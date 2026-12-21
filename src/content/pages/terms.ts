import { FACTS } from "../facts";

import type { ReadingPageContent } from "../types";

export const TERMS: ReadingPageContent = {
  title: "Điều khoản giao dịch",
  description:
    "Quyền và nghĩa vụ hai bên bằng lời thường: giao dịch hình thành khi nào, ký điện tử, các mốc thời gian, điều khoản in sẵn trong hợp đồng, giải quyết tranh chấp.",
  updated: "2026-12-22",
  summary: [
    "Trang này tóm tắt quyền và nghĩa vụ của hai bên bằng lời thường. Văn bản ràng buộc là hợp đồng hai bên đã ký.",
    "Chúng tôi chỉ bán cho doanh nghiệp. Không có giỏ hàng: mỗi đơn đi từ báo giá đến hợp đồng.",
  ],
  sections: [
    { id: "ben-ban", title: "Bên bán", slot: "seller" },
    {
      id: "ben-mua",
      title: "Bên mua",
      blocks: [
        {
          kind: "p",
          text: "Doanh nghiệp có mã số thuế. Không có tự đăng ký: tài khoản do nhân viên mở sau khi bạn gửi [yêu cầu mở tài khoản](/mo-tai-khoan).",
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
            "Bạn ký, rồi công ty ký. Hợp đồng ràng buộc hai bên khi cả hai đã ký.",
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
              `${FACTS.signDays} ngày sau khi gửi; quá ngày, hợp đồng không tự huỷ`,
            ],
            ["Trả đợt khi ký", `${FACTS.signingInstallmentDays} ngày kể từ ngày ký`],
            [
              "Khiếu nại số lượng, chất lượng",
              `${FACTS.returnWindowDays} ngày kể từ ngày giao đợt đó`,
            ],
            ["Trả lời khi giao không thành", `${FACTS.failedDeliveryReplyDays} ngày`],
            ["Khoản phí phát sinh", `Đến hạn sau ${FACTS.feeDueDays} ngày`],
          ],
        },
      ],
    },
    {
      id: "dieu-khoan-in-san",
      title: "Điều khoản in sẵn trong hợp đồng",
      blocks: [
        {
          kind: "p",
          text: "Các giá trị dưới đây là mặc định; hợp đồng của bạn ghi giá trị áp dụng.",
        },
        {
          kind: "list",
          items: [
            `Dung sai số lượng ±${FACTS.tolerancePercent}%, dùng để bớt phần giao thiếu nhỏ. Xem [Giao thiếu thùng](/doi-tra-khieu-nai#giao-thieu).`,
            `Bảo hành chất lượng in ${FACTS.warrantyMonths} tháng kể từ ngày giao.`,
            `${FACTS.freeSampleRounds} vòng in mẫu miễn phí.`,
            `Phạt vi phạm ${FACTS.penaltyPercent}% giá trị phần nghĩa vụ bị vi phạm; bên vi phạm còn bồi thường thiệt hại thực tế, trực tiếp.`,
            "Chậm thanh toán: chúng tôi có quyền yêu cầu trả lãi trên số tiền chậm trả theo lãi suất nợ quá hạn trung bình trên thị trường.",
            `Bất khả kháng: bên gặp sự kiện thông báo bằng văn bản trong ${FACTS.forceMajeureNoticeDays} ngày kể từ ngày sự kiện xảy ra.`,
          ],
        },
      ],
    },
    {
      id: "thiet-ke",
      title: "Thiết kế của bạn",
      blocks: [
        {
          kind: "p",
          text: "Bạn chịu trách nhiệm về nội dung, hình ảnh, nhãn hiệu và quyền sở hữu trí tuệ của thiết kế giao cho chúng tôi in. Chúng tôi chỉ in hàng loạt sau khi bạn duyệt mẫu in.",
        },
      ],
    },
    {
      id: "tom-tat",
      title: "Thanh toán, giao hàng, đổi trả, huỷ đơn",
      blocks: [
        {
          kind: "list",
          items: [
            "[Thanh toán](/thanh-toan): chuyển khoản theo các đợt của hợp đồng.",
            "[Giao hàng](/giao-hang): xe của công ty, nguyên chuyến, theo đợt; giá đã gồm vận chuyển.",
            "[Đổi trả và khiếu nại](/doi-tra-khieu-nai): chỉ khi lỗi in hoặc lỗi sản xuất.",
            "[Huỷ đơn](/huy-don): không phí trước khi in hàng loạt.",
          ],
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
