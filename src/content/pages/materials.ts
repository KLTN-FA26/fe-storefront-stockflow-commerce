export const MATERIALS = {
  title: "Chất liệu",
  description:
    "Chất liệu của từng loại ly, túi và ảnh hưởng của chất liệu đến màu in: giấy trắng, giấy kraft và nhựa trong.",
  updated: "2026-12-22",
  summary: [
    "Màu nền của ly và túi ảnh hưởng đến màu in thành phẩm. Quý khách nên chọn nền trước, chọn màu mực sau.",
  ],
  inks: {
    id: "mau-tren-nen",
    title: "Màu in trên từng loại nền",
    note: "Cùng một hình in trên ba nền. Hình minh họa; màu in thực tế theo mẫu in Quý khách đã duyệt.",
  },
  goods: { id: "tung-loai", title: "Loại sản phẩm nhận in" },
  related: [
    { href: "/san-pham", label: "Sản phẩm" },
    { href: "/phuong-phap-in", label: "Công nghệ in" },
  ],
} as const;

export interface StockGround {
  code: "WHITE" | "KRAFT" | "CLEAR";
  name: string;
  /** The goods of this ground. */
  goods: string;
  text: string;
}

/** What each ground does to an ink (BE V20270421000100 print materials; white is an ink on plastic only). */
export const STOCK_GROUNDS: readonly StockGround[] = [
  {
    code: "WHITE",
    name: "Nền trắng",
    goods: "Ly giấy trắng, túi kraft trắng",
    text: "Phần màu trắng của thiết kế là màu của chất liệu, không in mực trắng.",
  },
  {
    code: "KRAFT",
    name: "Nền kraft",
    goods: "Ly giấy kraft, túi kraft nâu",
    text: "Màu in tối và trầm hơn, màu sáng có thể không rõ. Công cụ thiết kế cảnh báo khi thiết kế dùng màu sáng trên nền này.",
  },
  {
    code: "CLEAR",
    name: "Nhựa trong",
    goods: "Ly nhựa PET, ly nhựa PP",
    text: "Màu trắng được tính là một màu mực, chỉ in được bằng công nghệ có mực trắng. Xem [Công nghệ in](/phuong-phap-in).",
  },
];
