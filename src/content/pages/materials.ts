import type { ReadingPageContent } from "../types";

export const MATERIALS: ReadingPageContent = {
  title: "Chất liệu",
  description:
    "Chất liệu của từng loại ly và túi, và chất liệu làm màu in lên khác nhau thế nào: giấy trắng, giấy kraft, nhựa trong.",
  updated: "2026-12-22",
  summary: [
    "Mỗi loại ly, túi làm từ một chất liệu, và chất liệu quyết định màu in lên trông thế nào.",
    "Trên giấy kraft, màu in tối và trầm hơn. Trên nhựa trong, màu trắng phải in bằng mực trắng.",
  ],
  sections: [
    { id: "tung-loai", title: "Chất liệu của từng loại", slot: "materials" },
    {
      id: "mau-tren-nen",
      title: "Màu in trên từng kiểu nền",
      blocks: [
        {
          kind: "table",
          caption: "Màu in trên từng kiểu nền chất liệu",
          head: ["Nền", "Điều cần biết"],
          rows: [
            ["Nền trắng", "Phần màu trắng của thiết kế là màu của chất liệu, không in mực trắng."],
            [
              "Nền tối (kraft)",
              "Màu sáng khó lên. Công cụ thiết kế cảnh báo khi thiết kế dùng màu sáng trên nền này.",
            ],
            ["Nhựa trong", "Màu trắng là một màu mực, chỉ in được bằng cách in có mực trắng."],
          ],
        },
        {
          kind: "p",
          text: "Cách in nào có mực trắng: xem [Cách in](/phuong-phap-in#so-sanh).",
        },
      ],
    },
  ],
  related: [
    { href: "/san-pham", label: "Sản phẩm nhận in" },
    { href: "/phuong-phap-in", label: "Cách in" },
  ],
};
