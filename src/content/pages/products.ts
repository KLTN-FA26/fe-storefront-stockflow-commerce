/**
 * The products page. A product's lines say what its surface does to white and to pale inks, from the print materials (BE
 * V20270421000100: tone and customer note) and the white-ink rule; the page states no size, no price and no minimum of
 * its own (docs/content-sources.md).
 */

export type ProductCode =
  | "CUP_PAPER_WHITE"
  | "CUP_KRAFT"
  | "CUP_PET"
  | "CUP_PP"
  | "BOWL_KRAFT"
  | "BOX_WHITE"
  | "BAG_KRAFT_BROWN"
  | "BAG_KRAFT_WHITE";

export interface ProductEntry {
  code: ProductCode;
  name: string;
  text: string;
}

/** The place of a product on the page, also what other pages link to and what the catalogue calls it in its address. */
export const productAnchor = (code: ProductCode) => code.toLowerCase().replaceAll("_", "-");

/** Where the print configuration calls it otherwise: a bowl has no type of its own, it is set up as a kraft cup. */
const PRINTED_AS: Partial<Record<ProductCode, string>> = {
  BOWL_KRAFT: "CUP_KRAFT",
  BOX_WHITE: "BOX_KRAFT_WHITE",
};

/** The product type of the print configuration (print-facts) that says how a product is printed. */
export const printTypeOf = (code: ProductCode): string => PRINTED_AS[code] ?? code;

/** The product of an anchor somebody's address names; nothing for one there is none of. */
export const productAt = (anchor: string | null) =>
  PRODUCTS.items.find(({ code }) => productAnchor(code) === anchor);

export const PRODUCTS = {
  title: "Sản phẩm",
  seoTitle: "Ly, tô, hộp bánh, túi giấy nhận in theo thiết kế",
  description:
    "Nhận in theo thiết kế: ly giấy trắng, ly giấy kraft, ly nhựa PET, ly nhựa PP, tô giấy kraft, hộp bánh, túi kraft nâu, túi kraft trắng. Đặt theo thùng.",
  updated: "2026-12-25",
  summary: ["Ly, tô, hộp bánh và túi giấy, in theo thiết kế của doanh nghiệp."],
  items: [
    {
      code: "CUP_PAPER_WHITE",
      name: "Ly giấy trắng",
      text: "Phần để trắng trong thiết kế là màu của giấy, không cần mực trắng. Phù hợp cả với màu nhạt.",
    },
    {
      code: "CUP_KRAFT",
      name: "Ly giấy kraft",
      text: "Trên nền nâu, màu trắng phải in bằng mực trắng và có thể không lên rõ, màu rất nhạt cũng vậy. Màu đậm phù hợp hơn.",
    },
    {
      code: "CUP_PET",
      name: "Ly nhựa PET",
      text: "Thành ly trong, nhìn rõ đồ uống. Phần màu trắng của thiết kế được in bằng mực trắng.",
    },
    {
      code: "CUP_PP",
      name: "Ly nhựa PP",
      text: "Thành ly mờ hơn ly nhựa PET, có loại đáy phẳng và đáy bầu. Phần màu trắng cũng cần in bằng mực trắng.",
    },
    {
      code: "BOWL_KRAFT",
      name: "Tô giấy kraft",
      text: "Thân tô thấp và rộng, hình in chạy thành một dải quanh tô. Trên nền nâu, màu đậm lên rõ nhất.",
    },
    {
      code: "BOX_WHITE",
      name: "Hộp bánh",
      text: "Hình in nằm phẳng trên từng mặt hộp. Nền giấy trắng, phần để trắng trong thiết kế không cần mực.",
    },
    {
      code: "BAG_KRAFT_BROWN",
      name: "Túi kraft nâu",
      text: "Cùng nền nâu với ly giấy kraft: màu đậm lên rõ, màu trắng và màu rất nhạt có thể không rõ.",
    },
    {
      code: "BAG_KRAFT_WHITE",
      name: "Túi kraft trắng",
      text: "Phần để trắng là màu của giấy, như ly giấy trắng. Phù hợp cả với màu nhạt và màu đậm.",
    },
  ] as const satisfies readonly ProductEntry[],
  carton: {
    id: "theo-thung",
    title: "Đặt hàng theo thùng",
    picture: {
      src: "/landing/real/s5-packing-topdown.webp",
      alt: "Ly giấy xếp chồng, bọc túi và đặt trong thùng carton",
    },
    text: [
      "Số lượng trên báo giá, đơn hàng và hợp đồng được tính theo nguyên thùng. Báo giá ghi giá mỗi thùng, số cái trong thùng và giá tính ra mỗi cái.",
      "Mỗi mặt hàng có số thùng tối thiểu riêng; nhân viên kinh doanh thông báo khi tiếp nhận yêu cầu.",
    ],
  },
} as const;
