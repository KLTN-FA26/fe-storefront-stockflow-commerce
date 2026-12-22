export const MATERIALS = {
  title: "Chất liệu",
  description:
    "Chất liệu của từng loại ly và túi, và chất liệu làm màu in lên khác nhau thế nào: giấy trắng, giấy kraft, nhựa trong.",
  updated: "2026-12-22",
  summary: [
    "Màu nền của ly, túi quyết định màu in lên trông thế nào. Chọn nền trước, chọn màu mực sau.",
  ],
  inks: {
    id: "mau-tren-nen",
    title: "Màu in trên từng kiểu nền",
    note: "Cùng một hình in trên ba nền. Hình minh hoạ; màu in thật theo mẫu in bạn duyệt.",
  },
  goods: { id: "tung-loai", title: "Loại hàng nhận in" },
  related: [
    { href: "/san-pham", label: "Sản phẩm nhận in" },
    { href: "/phuong-phap-in", label: "Cách in" },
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
    text: "Màu in tối và trầm hơn, màu sáng khó lên. Công cụ thiết kế cảnh báo khi thiết kế dùng màu sáng trên nền này.",
  },
  {
    code: "CLEAR",
    name: "Nhựa trong",
    goods: "Ly nhựa PET, ly nhựa PP",
    text: "Màu trắng là một màu mực, chỉ in được bằng cách in có mực trắng. Xem [Cách in](/phuong-phap-in).",
  },
];
