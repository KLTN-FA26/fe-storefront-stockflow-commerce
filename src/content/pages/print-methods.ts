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
  title: "Cách in",
  description:
    "So sánh các cách in: số màu tối đa, mực trắng, số lượng nên đặt, thời gian in, loại hàng in được.",
  updated: "2026-12-22",
  summary: [
    "Chọn theo thiết kế trước: mảng màu phẳng hay ảnh có chuyển sắc. Sau đó xem số màu và số lượng.",
  ],
  /** The opening: the same picture as each method prints it. */
  marks: {
    subject: "Quả cam vẽ phóng to",
    note: "Cùng một hình, vẽ phóng to theo từng cách in. Hình minh hoạ, không phải bản in thật.",
  },
  compare: { id: "so-sanh", title: "So sánh các cách in" },
  /** The rows of quantity and time inside the comparison. */
  minimums: { id: "so-luong", title: "Số lượng và thời gian in" },
  methods: [
    {
      code: "SCREEN",
      name: "In lụa",
      how: "Gạt mực qua khuôn lưới, in thẳng lên ly đã thành hình.",
      suits: "Logo, chữ và mảng màu phẳng.",
    },
    {
      code: "DRY_OFFSET",
      name: "In offset khô",
      how: "Trục cao su nhận đủ các màu rồi lăn một lần lên ly đã thành hình.",
      suits: "Logo và hình nhiều mảng màu phẳng.",
    },
    {
      code: "OFFSET",
      name: "In offset",
      how: "In lên giấy phẳng, sau đó mới cắt và cuốn thành ly.",
      suits: "Ảnh và hình có chuyển sắc.",
    },
    {
      code: "FLEXO",
      name: "In flexo",
      how: "Bản in mềm lăn trên giấy phẳng, mỗi trục một màu, rồi mới cuốn thành ly.",
      suits: "Ảnh, hình có chuyển sắc và mảng màu lớn.",
    },
  ] as const satisfies readonly MethodProfile[],
  layouts: {
    id: "bo-cuc",
    title: "Hình in nằm ở đâu trên ly",
    picture: {
      src: "/landing/real/s3-fan-blanks.webp",
      alt: "Chồng giấy cắt hình rẻ quạt, thân ly trước khi cuốn",
    },
    items: [
      { code: "ONE_SIDE", name: "Một mặt", text: "Một khung in ở mặt trước." },
      { code: "TWO_SIDES", name: "Hai mặt", text: "Hai khung in, trước và sau." },
      {
        code: "FULL_WRAP",
        name: "Quấn quanh thân",
        text: "Hình chạy hết thân ly. Chi tiết không được nằm trên đường nối.",
      },
    ] as const satisfies readonly LayoutEntry[],
  },
  options: { id: "loai-hang", title: "Loại hàng nào in được cách nào" },
  choice: {
    id: "ai-chon",
    title: "Ai chọn cách in",
    text: [
      "Bạn chọn cách in và bố cục trên từng thiết kế. Khi trả thiết kế về, người duyệt có thể gợi ý cách in khác; thiết kế vẫn giữ cách in bạn đã chọn.",
      "Công cụ thiết kế đếm số màu và báo khi vượt số màu của cách in, hoặc khi thiết kế cần mực trắng mà cách in không có.",
    ],
  },
  related: [
    { href: "/huong-dan-thiet-ke", label: "Gửi thiết kế" },
    { href: "/chat-lieu", label: "Màu in trên từng chất liệu" },
  ],
} as const;
