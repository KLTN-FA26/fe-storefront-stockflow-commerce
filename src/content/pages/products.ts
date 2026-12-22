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

export interface ProductGroup {
  id: string;
  title: string;
  products: readonly [ProductEntry, ProductEntry];
}

export const PRODUCTS = {
  title: "Sản phẩm nhận in",
  description:
    "Sáu loại hàng nhận in theo thiết kế: ly giấy trắng, ly giấy kraft, ly nhựa PET, ly nhựa PP, túi kraft nâu, túi kraft trắng. Đặt theo thùng.",
  updated: "2026-12-22",
  summary: [
    "Bốn loại ly và hai loại túi, in theo thiết kế của doanh nghiệp bạn. Chọn theo màu nền trước: nền quyết định màu in lên trông thế nào.",
  ],
  /** What the name on the pictures is. */
  sampleNote: "Tên in trên ảnh là mẫu minh hoạ.",
  groups: [
    {
      id: "ly-giay",
      title: "Ly giấy",
      products: [
        {
          code: "CUP_PAPER_WHITE",
          name: "Ly giấy trắng",
          text: "Hợp với thiết kế có màu sáng. Phần màu trắng của thiết kế là màu giấy, không in mực trắng.",
        },
        {
          code: "CUP_KRAFT",
          name: "Ly giấy kraft",
          text: "Hợp với logo màu đậm. Màu in tối và trầm hơn trên nền nâu; màu trắng hoặc rất nhạt có thể không lên rõ.",
        },
      ],
    },
    {
      id: "ly-nhua",
      title: "Ly nhựa",
      products: [
        {
          code: "CUP_PET",
          name: "Ly nhựa PET",
          text: "Thành ly trong, nhìn rõ đồ uống. Muốn có màu trắng thì phải in bằng mực trắng.",
        },
        {
          code: "CUP_PP",
          name: "Ly nhựa PP",
          text: "Thành ly mờ hơn PET. Màu trắng cũng là một màu mực, phải in bằng mực trắng.",
        },
      ],
    },
    {
      id: "tui-kraft",
      title: "Túi kraft",
      products: [
        {
          code: "BAG_KRAFT_BROWN",
          name: "Túi kraft nâu",
          text: "Cùng nền nâu với ly kraft, nên dùng màu đậm.",
        },
        {
          code: "BAG_KRAFT_WHITE",
          name: "Túi kraft trắng",
          text: "Nền trắng, dùng được cả màu sáng.",
        },
      ],
    },
  ] as const satisfies readonly ProductGroup[],
  carton: {
    id: "theo-thung",
    title: "Đặt theo thùng",
    picture: {
      src: "/landing/real/s5-packing-topdown.webp",
      alt: "Ly giấy xếp thành cây, luồn túi rồi đặt vào thùng carton",
    },
    text: [
      "Số lượng trên báo giá, đơn hàng và hợp đồng là số thùng, không đặt lẻ cái. Mỗi mặt hàng ghi số cái mỗi thùng; đơn giá ghi theo cái.",
      "Mỗi mặt hàng trên báo giá có số thùng tối thiểu theo bậc giá thấp nhất.",
    ],
  },
  price: {
    id: "gia",
    title: "Giá gồm những gì",
    caption: "Các khoản trên báo giá",
    rows: [
      [
        "Đơn giá",
        "Theo cái, đã gồm vận chuyển đến địa điểm giao, theo lịch và số đợt giao đã thống nhất",
      ],
      ["Thuế VAT", "Ghi theo từng mặt hàng"],
      ["Phí bản in", "Nếu có, là một dòng riêng"],
      ["Phụ phí theo thùng", "Nếu có, là một dòng riêng"],
    ],
    foot: "Báo giá không có dòng phí vận chuyển riêng.",
  },
  models: {
    id: "xem-mau",
    title: "Xem mẫu cụ thể",
    text: "Dung tích, kích thước và quy cách thùng của từng mẫu nằm trong [danh mục](/catalog), mở được sau khi đăng nhập.",
  },
  related: [
    { href: "/phuong-phap-in", label: "Loại nào in được cách nào" },
    { href: "/chat-lieu", label: "Màu in trên từng chất liệu" },
  ],
} as const;
