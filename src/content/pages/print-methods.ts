/**
 * The print-method page. What a method is and which artwork suits it is written here (BE print configuration
 * V20270421000200: which methods print the formed cup and which the flat sheet; tone SOLID or PHOTO); every figure
 * comes from the back end (features/site-info), because staff change them on the print-method screen.
 */

export type MethodProcess = "SCREEN" | "DRY_OFFSET" | "OFFSET" | "FLEXO";
export type LayoutCode = "ONE_SIDE" | "TWO_SIDES" | "FULL_WRAP";

export interface MethodProfile {
  code: MethodProcess;
  name: string;
  /** What the near picture shows and how the ink gets there. */
  how: string;
  suits: string;
}

interface LayoutEntry {
  code: LayoutCode;
  name: string;
  text: string;
}

export const PRINT_METHODS = {
  title: "Công nghệ in",
  seoTitle: "Công nghệ in ly giấy, ly nhựa và túi kraft",
  description:
    "So sánh các công nghệ in: số màu tối đa, mực trắng, số lượng nên đặt, thời gian in và loại sản phẩm phù hợp.",
  updated: "2026-12-24",
  summary: "Cùng một quả cam, phóng to để thấy nét in của bốn công nghệ.",
  /** The opening: the same picture as each method prints it. */
  marks: {
    subject: "Hình quả cam phóng to",
    note: "Hình minh họa, không phải ảnh chụp bản in.",
  },
  compare: {
    id: "so-sanh",
    title: "So sánh các công nghệ in",
    note: "Số liệu tham khảo; chúng tôi vẫn nhận đơn hàng có số lượng ít hơn. Lịch giao hàng được ghi trong hợp đồng.",
  },
  /** The rows of quantity and time inside the comparison. */
  minimums: { id: "so-luong", title: "Số lượng và thời gian in" },
  methods: [
    {
      code: "SCREEN",
      name: "In lụa",
      how: "Lớp mực dày, gạt qua khuôn lưới, in lên ly và túi đã thành hình.",
      suits: "Logo, chữ và mảng màu phẳng.",
    },
    {
      code: "DRY_OFFSET",
      name: "In offset khô",
      how: "Các mảng màu phẳng cạnh nhau, in một lượt lên ly đã thành hình.",
      suits: "Logo và hình nhiều mảng màu phẳng.",
    },
    {
      code: "OFFSET",
      name: "In offset",
      how: "Chấm mực nhỏ của bốn màu ghép thành ảnh, in khi giấy còn phẳng.",
      suits: "Ảnh và hình có chuyển sắc.",
    },
    {
      code: "FLEXO",
      name: "In flexo",
      how: "Chấm mực lớn hơn, do bản in mềm lăn trên giấy còn phẳng.",
      suits: "Ảnh, chuyển sắc và mảng màu lớn.",
    },
  ] as const satisfies readonly MethodProfile[],
  layouts: {
    id: "loai-hang",
    title: "Vị trí hình in",
    items: [
      { code: "ONE_SIDE", name: "Một mặt", text: "Một khung in ở mặt trước." },
      { code: "TWO_SIDES", name: "Hai mặt", text: "Hai khung in, trước và sau." },
      {
        code: "FULL_WRAP",
        name: "Quấn quanh thân",
        text: "Hình in phủ quanh thân, trừ đường nối.",
      },
    ] as const satisfies readonly LayoutEntry[],
  },
  choice: {
    id: "ai-chon",
    text: "Quý khách chọn vị trí và công nghệ in cho từng thiết kế; mỗi loại sản phẩm có những lựa chọn riêng.",
  },
} as const;
