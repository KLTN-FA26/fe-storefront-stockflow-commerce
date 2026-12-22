import type { ReadingPageContent } from "../types";

/** The services outside, each with the part of the data that goes to it. */
export const OUTSIDE_SERVICES = {
  from: "StockFlow",
  items: [
    {
      name: "Dịch vụ thông báo giao dịch ngân hàng",
      data: "Giao dịch vào và ra tài khoản của chúng tôi: số tiền và nội dung chuyển khoản",
    },
    {
      name: "Nhà cung cấp hóa đơn điện tử",
      data: "Tên, mã số thuế, địa chỉ xuất hóa đơn, email nhận hóa đơn, hàng hóa và số tiền trên hóa đơn",
    },
    {
      name: "Dịch vụ gửi email",
      data: "Email người nhận và nội dung email: lời mời, mã xác thực (OTP), thông báo",
    },
    {
      name: "Dịch vụ lưu trữ tệp",
      data: "Tệp thiết kế, ảnh, hợp đồng, hóa đơn và tệp gửi qua chat",
    },
    {
      name: "Dịch vụ bản đồ",
      data: "Địa chỉ giao hàng khách hàng nhập, để gợi ý địa chỉ và tính khoảng cách đường bộ",
    },
  ],
} as const;

/** The page a contract's QR code opens: what it shows, and what it leaves out. */
export const VERIFICATION = {
  title: "Trang xác minh hợp đồng",
  shown: ["Số hợp đồng", "Tên hai công ty", "Trạng thái", "Thời điểm mỗi bên ký", "Mã băm của tệp"],
  hiddenLabel: "Không hiển thị",
  hidden: ["Số tiền", "Tên người ký"],
} as const;

export const PRIVACY: ReadingPageContent = {
  title: "Bảo vệ dữ liệu cá nhân",
  description:
    "Thông tin chúng tôi thu thập của doanh nghiệp và người liên hệ, thời điểm thu thập, mục đích sử dụng và các nhà cung cấp dịch vụ nhận dữ liệu.",
  updated: "2026-12-22",
  summary: [
    "Chúng tôi lưu giữ thông tin doanh nghiệp, người liên hệ, người nhận hàng, tin nhắn chat, tệp thiết kế, ảnh khách hàng tải lên và nhật ký thao tác.",
    "Một phần dữ liệu được chuyển cho các nhà cung cấp dịch vụ: thông báo giao dịch ngân hàng, hóa đơn điện tử, email, lưu trữ tệp và bản đồ.",
  ],
  sections: [
    {
      id: "form-mo-tai-khoan",
      title: "Khi gửi yêu cầu mở tài khoản",
      point: "Chúng tôi dùng thông tin trong biểu mẫu để liên hệ tư vấn và mở tài khoản.",
      blocks: [
        {
          kind: "p",
          text: "Biểu mẫu thu thập tên doanh nghiệp, mã số thuế, họ và tên người liên hệ, chức vụ, số điện thoại, email, tỉnh/thành phố, sản phẩm quan tâm, số lượng dự kiến mỗi tháng và ghi chú.",
        },
        {
          kind: "sheet",
          sheet: {
            title: "Yêu cầu mở tài khoản",
            options: { items: ["Đồng ý xử lý dữ liệu cá nhân"] },
            foot: "Ô đồng ý không được đánh dấu sẵn. Biểu mẫu chỉ gửi được sau khi ô này được đánh dấu.",
          },
        },
      ],
    },
    {
      id: "trong-tai-khoan",
      title: "Trong tài khoản",
      point:
        "Chúng tôi dùng thông tin trong tài khoản để liên lạc, thực hiện đơn hàng và xử lý trả hàng, hoàn tiền.",
      blocks: [
        {
          kind: "table",
          caption: "Thông tin lưu trong tài khoản và mục đích sử dụng",
          head: ["Thông tin", "Mục đích sử dụng"],
          rows: [
            [
              "Tên công ty, mã số thuế, địa chỉ đăng ký kinh doanh, người đại diện và chức vụ",
              "Lập báo giá, hợp đồng và hóa đơn",
            ],
            ["Email nhận hóa đơn", "Gửi hóa đơn điện tử"],
            [
              "Địa chỉ giao hàng và địa chỉ xuất hóa đơn, gồm tên và số điện thoại người nhận",
              "Giao hàng, lập hóa đơn",
            ],
            ["Tài khoản ngân hàng của doanh nghiệp (không bắt buộc)", "Hoàn tiền"],
            ["Email người liên hệ", "Đăng nhập và liên lạc"],
            ["Số điện thoại người liên hệ", "Liên lạc"],
            [
              "Tin nhắn và tệp gửi cho nhân viên kinh doanh qua chat",
              "Trao đổi về thiết kế, báo giá và đơn hàng",
            ],
            [
              "Tệp thiết kế, ảnh và tệp gốc khách hàng tải lên",
              "Duyệt thiết kế, in mẫu và sản xuất hàng loạt",
            ],
            ["Ảnh kèm yêu cầu trả hàng", "Xem xét yêu cầu trả hàng"],
          ],
        },
      ],
    },
    {
      id: "khi-ky",
      title: "Khi ký hợp đồng",
      point: "Hệ thống lưu thông tin về việc ký hợp đồng để làm bằng chứng.",
      blocks: [
        {
          kind: "p",
          text: "Thông tin gồm họ tên, chức danh và sự đồng ý của người ký, cùng địa chỉ IP, trình duyệt và mã băm của tệp hợp đồng.",
        },
      ],
    },
    {
      id: "nhat-ky",
      title: "Nhật ký thao tác",
      point: "Hệ thống ghi nhật ký các thao tác quan trọng, như ký hợp đồng và gửi yêu cầu.",
      blocks: [
        {
          kind: "p",
          text: "Nhật ký ghi tài khoản thực hiện, thời điểm và địa chỉ IP.",
        },
      ],
    },
    {
      id: "dich-vu-ngoai",
      title: "Nhà cung cấp dịch vụ",
      ground: true,
      point: "Các nhà cung cấp dịch vụ sau nhận một phần dữ liệu.",
      blocks: [
        {
          kind: "figure",
          name: "services",
        },
      ],
    },
    {
      id: "trang-xac-minh",
      title: "Trang xác minh hợp đồng",
      point: "Trang xác minh không hiển thị số tiền và tên người ký.",
      blocks: [
        {
          kind: "p",
          text: "Người có mã QR trên trang chứng nhận ký điện tử mở được trang xác minh mà không cần đăng nhập.",
        },
        { kind: "figure", name: "verification" },
      ],
    },
  ],
  related: [
    { href: "/dieu-khoan", label: "Điều khoản giao dịch" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
