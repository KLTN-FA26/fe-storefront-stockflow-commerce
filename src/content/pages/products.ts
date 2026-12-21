import type { ReadingPageContent } from "../types";

export const PRODUCTS: ReadingPageContent = {
  title: "Sản phẩm nhận in",
  description:
    "Sáu loại hàng nhận in theo thiết kế: ly giấy trắng, ly giấy kraft, ly nhựa PET, ly nhựa PP, túi kraft nâu, túi kraft trắng. Đặt theo thùng.",
  updated: "2026-12-22",
  summary: [
    "Chúng tôi nhận in bốn loại ly (giấy trắng, giấy kraft, nhựa PET, nhựa PP) và hai loại túi kraft (nâu, trắng).",
    "Bạn đặt theo thùng. Giá ghi trong báo giá Sale gửi cho bạn, đã gồm vận chuyển.",
  ],
  sections: [
    {
      id: "sau-loai",
      title: "Sáu loại hàng",
      blocks: [
        {
          kind: "table",
          caption: "Các loại hàng nhận in",
          head: ["Nhóm", "Loại"],
          rows: [
            ["Ly giấy", "Ly giấy trắng, ly giấy kraft"],
            ["Ly nhựa", "Ly nhựa PET, ly nhựa PP"],
            ["Túi", "Túi kraft nâu, túi kraft trắng"],
          ],
        },
        {
          kind: "p",
          text: "Mỗi loại in được bằng cách nào, theo bố cục nào: xem [Cách in](/phuong-phap-in#loai-hang). Chất liệu và lưu ý màu in: xem [Chất liệu](/chat-lieu).",
        },
      ],
    },
    {
      id: "theo-thung",
      title: "Đặt theo thùng",
      blocks: [
        {
          kind: "p",
          text: "Số lượng trên báo giá, đơn hàng và hợp đồng là số thùng, không đặt lẻ cái. Mỗi dòng ghi số cái mỗi thùng của mẫu đó; đơn giá ghi theo cái.",
        },
        {
          kind: "p",
          text: "Mỗi dòng báo giá có số thùng tối thiểu theo bậc giá thấp nhất của mẫu.",
        },
      ],
    },
    {
      id: "gia",
      title: "Giá gồm những gì",
      blocks: [
        {
          kind: "list",
          items: [
            "Thuế VAT ghi theo từng dòng hàng.",
            "Đơn giá đã gồm chi phí vận chuyển đến địa điểm giao, theo lịch và số đợt giao đã thống nhất. Báo giá không có dòng phí vận chuyển riêng.",
            "Báo giá có thể có thêm phí khuôn, bản in và phụ phí theo thùng; mỗi khoản là một dòng riêng.",
          ],
        },
      ],
    },
    {
      id: "xem-mau",
      title: "Xem mẫu cụ thể",
      blocks: [
        {
          kind: "p",
          text: "Dung tích, kích thước và quy cách thùng của từng mẫu nằm trong [danh mục](/catalog), mở được sau khi đăng nhập.",
        },
      ],
    },
  ],
  related: [
    { href: "/phuong-phap-in", label: "Cách in" },
    { href: "/chat-lieu", label: "Chất liệu" },
  ],
};
