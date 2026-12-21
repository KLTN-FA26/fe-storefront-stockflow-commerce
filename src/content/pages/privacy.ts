import type { ReadingPageContent } from "../types";

export const PRIVACY: ReadingPageContent = {
  title: "Bảo vệ dữ liệu cá nhân",
  description:
    "Chúng tôi thu những thông tin nào của doanh nghiệp và người liên hệ, ở bước nào, dùng vào việc gì và gửi qua những dịch vụ bên ngoài nào.",
  updated: "2026-12-22",
  summary: [
    "Chúng tôi giữ thông tin doanh nghiệp, người liên hệ, người nhận hàng, tin nhắn chat, tệp thiết kế và ảnh bạn tải lên, cùng nhật ký thao tác.",
    "Một phần dữ liệu đi qua dịch vụ bên ngoài: ngân hàng báo giao dịch, nhà cung cấp hoá đơn điện tử, thư điện tử, lưu trữ tệp và bản đồ.",
  ],
  sections: [
    {
      id: "form-mo-tai-khoan",
      title: "Khi bạn gửi yêu cầu mở tài khoản",
      blocks: [
        {
          kind: "p",
          text: "Form thu tên công ty, mã số thuế, họ tên người liên hệ, chức vụ, số điện thoại, email, tỉnh thành, sản phẩm quan tâm, sản lượng dự kiến và ghi chú. Sale dùng các thông tin này để liên hệ lại và mở tài khoản.",
        },
        {
          kind: "p",
          text: "Form có ô đồng ý xử lý dữ liệu cá nhân, không đánh dấu sẵn; chưa đánh dấu thì không gửi được.",
        },
      ],
    },
    {
      id: "trong-tai-khoan",
      title: "Trong tài khoản",
      blocks: [
        {
          kind: "table",
          caption: "Thông tin lưu trong tài khoản và nơi dùng",
          head: ["Thông tin", "Dùng vào"],
          rows: [
            [
              "Tên công ty, mã số thuế, địa chỉ đăng ký kinh doanh, người đại diện và chức vụ",
              "Báo giá, hợp đồng, hoá đơn",
            ],
            ["Email nhận hoá đơn", "Gửi hoá đơn điện tử"],
            [
              "Sổ địa chỉ giao hàng và xuất hoá đơn, gồm tên và số điện thoại người nhận",
              "Giao hàng, hoá đơn",
            ],
            ["Tài khoản ngân hàng của doanh nghiệp (không bắt buộc)", "Chỉ để hoàn tiền"],
            ["Email người liên hệ", "Đăng nhập và liên lạc"],
            ["Số điện thoại người liên hệ", "Liên lạc"],
            ["Tin nhắn và tệp gửi trong chat với Sale", "Trao đổi về thiết kế, báo giá, đơn hàng"],
            ["Tệp thiết kế, ảnh và tệp gốc bạn tải lên", "Duyệt thiết kế, in mẫu và in hàng loạt"],
            ["Ảnh kèm yêu cầu trả hàng", "Xét yêu cầu trả hàng"],
          ],
        },
      ],
    },
    {
      id: "khi-ky",
      title: "Khi ký hợp đồng",
      blocks: [
        {
          kind: "p",
          text: "Hệ thống lưu họ tên, chức danh và sự đồng ý của người ký, cùng địa chỉ IP, trình duyệt và mã băm của tệp hợp đồng, làm bằng chứng của chữ ký.",
        },
      ],
    },
    {
      id: "nhat-ky",
      title: "Nhật ký thao tác",
      blocks: [
        {
          kind: "p",
          text: "Nhiều thao tác ghi dữ liệu (như ký hợp đồng, gửi yêu cầu) được lưu vào nhật ký, kèm tài khoản thực hiện, thời điểm và địa chỉ IP.",
        },
      ],
    },
    {
      id: "dich-vu-ngoai",
      title: "Dịch vụ bên ngoài",
      blocks: [
        {
          kind: "table",
          caption: "Dữ liệu đi qua dịch vụ bên ngoài",
          head: ["Dịch vụ", "Dữ liệu"],
          rows: [
            [
              "Dịch vụ báo giao dịch ngân hàng",
              "Giao dịch vào và ra tài khoản công ty: số tiền và nội dung chuyển khoản",
            ],
            [
              "Nhà cung cấp hoá đơn điện tử",
              "Tên, mã số thuế, địa chỉ xuất hoá đơn, email nhận hoá đơn, hàng và tiền của hoá đơn",
            ],
            [
              "Dịch vụ gửi thư điện tử",
              "Email người nhận và nội dung thư: lời mời, mã ký, thông báo",
            ],
            ["Dịch vụ lưu trữ tệp", "Tệp thiết kế, ảnh, hợp đồng, hoá đơn và tệp gửi trong chat"],
            ["Dịch vụ bản đồ", "Địa chỉ bạn gõ khi thêm địa chỉ giao hàng"],
          ],
        },
      ],
    },
    {
      id: "trang-xac-minh",
      title: "Trang xác minh hợp đồng",
      blocks: [
        {
          kind: "p",
          text: "Ai quét mã QR trên trang chứng thực đều mở được trang xác minh. Trang chỉ hiện số hợp đồng, tên hai công ty, trạng thái, thời điểm mỗi bên ký và mã băm của tệp; không hiện số tiền, không hiện tên người ký.",
        },
      ],
    },
  ],
  related: [
    { href: "/dieu-khoan", label: "Điều khoản giao dịch" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
