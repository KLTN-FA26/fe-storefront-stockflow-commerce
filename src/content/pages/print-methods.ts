/**
 * The print-method page. What a method is and which artwork suits it is written here (BE print configuration
 * V20270421000200: which methods print the formed cup and which the flat sheet; tone SOLID or PHOTO); every figure
 * comes from the back end (features/site-info), because staff change them on the print-method screen.
 */

export type MethodProcess = "SCREEN" | "DRY_OFFSET" | "OFFSET" | "FLEXO";

export interface MethodProfile {
  code: MethodProcess;
  name: string;
  how: string;
  suits: string;
}

export interface LayoutEntry {
  code: "ONE_SIDE" | "TWO_SIDES" | "FULL_WRAP";
  name: string;
  text: string;
}

export const PRINT_METHODS = {
  title: "Công nghệ in",
  description:
    "So sánh các công nghệ in: số màu tối đa, mực trắng, số lượng nên đặt, thời gian in và loại sản phẩm phù hợp.",
  updated: "2026-12-22",
  summary: [
    "Quý khách chọn công nghệ in theo thiết kế: mảng màu phẳng hoặc ảnh có chuyển sắc; sau đó xét số màu và số lượng.",
  ],
  /** The opening: the same picture as each method prints it. */
  marks: {
    subject: "Hình quả cam phóng to",
    note: "Cùng một hình, phóng to theo từng công nghệ in. Hình minh họa, không phải ảnh chụp bản in.",
  },
  compare: { id: "so-sanh", title: "So sánh các công nghệ in" },
  /** The rows of quantity and time inside the comparison. */
  minimums: { id: "so-luong", title: "Số lượng và thời gian in" },
  methods: [
    {
      code: "SCREEN",
      name: "In lụa",
      how: "Mực được gạt qua khuôn lưới, in trực tiếp lên ly đã thành hình.",
      suits: "Logo, chữ và mảng màu phẳng.",
    },
    {
      code: "DRY_OFFSET",
      name: "In offset khô",
      how: "Trục cao su nhận đủ các màu, in một lượt lên ly đã thành hình.",
      suits: "Logo và hình nhiều mảng màu phẳng.",
    },
    {
      code: "OFFSET",
      name: "In offset",
      how: "In trên giấy phẳng, sau đó cắt và cuốn thành ly.",
      suits: "Ảnh và hình có chuyển sắc.",
    },
    {
      code: "FLEXO",
      name: "In flexo",
      how: "Bản in mềm lăn trên giấy phẳng, mỗi trục in một màu; giấy được cuốn thành ly sau khi in.",
      suits: "Ảnh, hình có chuyển sắc và mảng màu lớn.",
    },
  ] as const satisfies readonly MethodProfile[],
  layouts: {
    id: "bo-cuc",
    title: "Vị trí hình in trên ly",
    picture: {
      src: "/landing/real/s3-fan-blanks.webp",
      alt: "Giấy cắt hình rẻ quạt, phần thân ly trước khi cuốn",
    },
    items: [
      { code: "ONE_SIDE", name: "Một mặt", text: "Một khung in ở mặt trước." },
      { code: "TWO_SIDES", name: "Hai mặt", text: "Hai khung in, trước và sau." },
      {
        code: "FULL_WRAP",
        name: "Quấn quanh thân",
        text: "Hình in phủ quanh thân ly. Không đặt chi tiết trên đường nối.",
      },
    ] as const satisfies readonly LayoutEntry[],
  },
  options: { id: "loai-hang", title: "Công nghệ in theo loại sản phẩm" },
  choice: {
    id: "ai-chon",
    title: "Lựa chọn công nghệ in",
    text: [
      "Quý khách chọn công nghệ in và vị trí hình in cho từng thiết kế. Khi trả lại thiết kế, chúng tôi có thể đề xuất công nghệ in khác; thiết kế vẫn giữ công nghệ Quý khách đã chọn.",
      "Công cụ thiết kế đếm số màu của thiết kế. Thiết kế vượt số màu tối đa của công nghệ in, hoặc cần mực trắng mà công nghệ in không có, phải được sửa trước khi gửi duyệt.",
    ],
  },
  related: [
    { href: "/huong-dan-thiet-ke", label: "Hướng dẫn thiết kế" },
    { href: "/chat-lieu", label: "Chất liệu" },
  ],
} as const;
