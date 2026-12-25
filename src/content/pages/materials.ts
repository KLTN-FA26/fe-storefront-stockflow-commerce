/**
 * The materials page. What a stock does to an ink is from the back end's print rules (V20270421000100 print materials;
 * PrintColours: white is refused on kraft and plastic by a method that has no white ink), docs/content-sources.md.
 */
export const MATERIALS = {
  title: "Chất liệu",
  seoTitle: "Chất liệu ly giấy, ly nhựa và túi kraft",
  description:
    "Chất liệu của từng loại ly, tô, hộp, túi và ảnh hưởng của chất liệu đến màu in: giấy trắng, giấy kraft và nhựa trong.",
  updated: "2026-12-25",
  summary: ["Quý khách nên chọn nền trước,", "chọn màu mực sau."],
  /** One print over the three stocks, in the ink the visitor picks. */
  inks: { id: "mau-tren-nen", title: "Màu mực" },
  stocks: { id: "tung-loai", title: "Ba loại nền" },
  white: {
    id: "mau-trang",
    title: "Màu trắng",
    note: "Hình minh họa; màu in thực tế có thể khác.",
  },
} as const;

interface StockGround {
  code: "WHITE" | "KRAFT" | "CLEAR";
  name: string;
  /** The goods of this ground. */
  goods: string;
  /** What it does to an ink. */
  text: string;
  /** What is white on it, and what it takes to have white there. */
  white: string;
  how: string;
}

export const STOCK_GROUNDS: readonly StockGround[] = [
  {
    code: "WHITE",
    name: "Nền trắng",
    goods: "Ly giấy trắng, hộp bánh, túi kraft trắng",
    text: "Màu in gần với màu mực nhất.",
    white: "Trên nền trắng, màu\u00a0trắng là màu của giấy.",
    how: "Không cần mực trắng.",
  },
  {
    code: "KRAFT",
    name: "Nền kraft",
    goods: "Ly giấy kraft, tô giấy kraft, túi kraft nâu",
    text: "Màu in tối và trầm hơn, màu sáng có thể không rõ.",
    white: "Trên nền kraft, chỗ\u00a0để\u00a0trống có màu\u00a0nâu.",
    how: "Muốn có màu trắng phải in mực trắng; màu có thể không lên rõ.",
  },
  {
    code: "CLEAR",
    name: "Nhựa trong",
    goods: "Ly nhựa PET, ly nhựa PP",
    text: "Màu in rõ, hơi trong; chỗ không in nhìn thấy đồ uống bên trong.",
    white: "Trên nhựa trong, màu\u00a0trắng phải in bằng mực\u00a0trắng.",
    how: "Màu trắng được tính là một màu mực, chỉ in được bằng [công nghệ có mực trắng](/phuong-phap-in).",
  },
];
