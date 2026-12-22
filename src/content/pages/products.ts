/**
 * The products page. A product's line says what its surface does to a print, from the print materials (BE
 * V20270421000100: tone and customer note) and the white-ink rule; the page states no size, price or minimum.
 */

export type ProductCode =
  "CUP_PAPER_WHITE" | "CUP_KRAFT" | "CUP_PET" | "CUP_PP" | "BAG_KRAFT_BROWN" | "BAG_KRAFT_WHITE";

export interface ProductEntry {
  code: ProductCode;
  name: string;
  text: string;
}

export const PRODUCTS = {
  title: "Sản phẩm",
  description:
    "Sáu loại sản phẩm nhận in theo thiết kế: ly giấy trắng, ly giấy kraft, ly nhựa PET, ly nhựa PP, túi kraft nâu, túi kraft trắng. Đặt hàng theo thùng.",
  updated: "2026-12-22",
  summary: [
    "Bốn loại ly và hai loại túi, in theo thiết kế của doanh nghiệp. Màu nền ảnh hưởng đến màu in thành phẩm, Quý khách nên chọn nền trước.",
  ],
  items: [
    {
      code: "CUP_PAPER_WHITE",
      name: "Ly giấy trắng",
      text: "Phù hợp với thiết kế có màu sáng. Phần màu trắng của thiết kế là màu của giấy, không in mực trắng.",
    },
    {
      code: "CUP_KRAFT",
      name: "Ly giấy kraft",
      text: "Phù hợp với logo màu đậm. Trên nền nâu, màu in tối và trầm hơn; màu trắng hoặc màu rất nhạt có thể không rõ.",
    },
    {
      code: "CUP_PET",
      name: "Ly nhựa PET",
      text: "Thành ly trong, nhìn rõ đồ uống. Màu trắng trong thiết kế được in bằng mực trắng.",
    },
    {
      code: "CUP_PP",
      name: "Ly nhựa PP",
      text: "Thành ly mờ hơn ly nhựa PET. Màu trắng cũng được in bằng mực trắng.",
    },
    {
      code: "BAG_KRAFT_BROWN",
      name: "Túi kraft nâu",
      text: "Cùng nền nâu với ly giấy kraft, phù hợp với màu đậm.",
    },
    {
      code: "BAG_KRAFT_WHITE",
      name: "Túi kraft trắng",
      text: "Nền trắng, phù hợp với cả màu sáng và màu đậm.",
    },
  ] as const satisfies readonly ProductEntry[],
  /** Under the products: what the name on the pictures and the figures beside them are. */
  sampleNote:
    "Tên in trên ảnh chỉ để minh họa. Số lượng và số ngày của từng công nghệ in là số liệu tham khảo; chúng tôi vẫn nhận đơn hàng có số lượng ít hơn. Lịch giao hàng được ghi trong hợp đồng.",
  carton: {
    id: "theo-thung",
    title: "Đặt hàng theo thùng",
    picture: {
      src: "/landing/real/s5-packing-topdown.webp",
      alt: "Ly giấy xếp chồng, bọc túi và đặt trong thùng carton",
    },
    text: [
      "Số lượng trên báo giá, đơn hàng và hợp đồng được tính theo nguyên thùng. Mỗi mặt hàng ghi rõ số cái trong một thùng; đơn giá được tính theo cái.",
      "Đơn giá trên báo giá áp dụng cho đúng số thùng đã báo. Khi cần số lượng khác, Quý khách đề nghị báo giá lại.",
    ],
  },
  price: {
    id: "gia",
    title: "Cơ cấu giá",
    caption: "Các khoản mục trên báo giá",
    rows: [
      [
        "Đơn giá",
        "Tính theo cái, chưa gồm thuế GTGT; đã gồm vận chuyển đến địa điểm giao hàng, theo lịch và số đợt giao hàng đã thống nhất",
      ],
      ["Thuế GTGT", "Ghi theo từng mặt hàng"],
      ["Phí khuôn, bản in", "Nếu có, được ghi thành một dòng riêng"],
      ["Phụ phí theo thùng", "Nếu có, được ghi thành một dòng riêng"],
    ],
    foot: "Báo giá không ghi phí vận chuyển thành dòng riêng.",
  },
  models: {
    id: "xem-mau",
    title: "Thông số sản phẩm",
    text: "Dung tích, kích thước và quy cách đóng thùng của từng mẫu có trong [Danh mục đặt in](/catalog), hiển thị sau khi đăng nhập.",
  },
  related: [
    { href: "/phuong-phap-in", label: "Công nghệ in" },
    { href: "/chat-lieu", label: "Chất liệu" },
  ],
} as const;
