import type { ReadingPageContent } from "../types";

export const PRIVACY: ReadingPageContent = {
  title: "Bảo vệ dữ liệu cá nhân",
  description:
    "Chúng tôi thu những thông tin nào của doanh nghiệp và người liên hệ, ở bước nào, và dùng vào việc gì.",
  updated: "2026-12-22",
  summary: [
    "Trang này nói chúng tôi thu những thông tin nào của doanh nghiệp và người liên hệ, ở bước nào, và dùng vào việc gì.",
  ],
  sections: [
    {
      id: "form-mo-tai-khoan",
      title: "Khi bạn gửi yêu cầu mở tài khoản",
      blocks: [
        {
          kind: "p",
          text: "Form thu tên công ty, mã số thuế, họ tên người liên hệ, chức vụ, số điện thoại, email, tỉnh thành, sản phẩm quan tâm, sản lượng dự kiến và ghi chú. Nhân viên Sale dùng các thông tin này để liên hệ lại và mở tài khoản.",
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
            ["Sổ địa chỉ giao hàng và xuất hoá đơn", "Giao hàng, hoá đơn"],
            ["Tài khoản ngân hàng của doanh nghiệp (không bắt buộc)", "Chỉ để hoàn tiền"],
            ["Email và số điện thoại người liên hệ", "Đăng nhập và liên lạc"],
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
      id: "trang-xac-minh",
      title: "Trang xác minh hợp đồng",
      blocks: [
        {
          kind: "p",
          text: "Ai có mã tra cứu đều mở được trang xác minh. Trang chỉ hiện số hợp đồng, tên hai công ty, trạng thái, thời điểm mỗi bên ký và mã băm của tệp; không hiện số tiền, không hiện tên người ký.",
        },
      ],
    },
  ],
  related: [
    { href: "/dieu-khoan", label: "Điều khoản giao dịch" },
    { href: "/lien-he", label: "Liên hệ" },
  ],
};
