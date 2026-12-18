// Words of the ink list and the image's print fields (FE-02 §A4, SF-3).

export const INK_LABELS = {
  title: "Mực in",
  description:
    "Mỗi màu bạn dùng là một mực in. Đặt tên và mã màu cần khớp (vd PANTONE 534 C) để xưởng in pha đúng màu.",
  count: (colours: number, limit: number) => `${colours}/${limit} màu`,
  plates: (plates: number) => `${plates} bản in`,
  chip: (colours: number, limit: number) => `${colours}/${limit} màu`,
  chipLabel: "Mực in và số màu",
  overBlock:
    "Thiết kế dùng nhiều màu hơn cách in cho phép. Bớt màu hoặc đổi cách in rồi mới gửi duyệt được.",
  overReview:
    "Thiết kế dùng nhiều màu hơn mức thường của cách in: vẫn gửi được, Điều phối sẽ xem lại.",
  underbase: "Lót trắng dưới hình in",
  empty: "Chưa có màu nào. Màu bạn dùng cho chữ, nét vẽ, nền sẽ tự vào danh sách này.",
  remove: (hex: string) => `Bỏ mực ${hex}`,
  inUse: "Màu này đang được dùng, không bỏ được",
  name: (hex: string) => `Tên mực ${hex}`,
  namePlaceholder: "Tên mực (vd Xanh logo)",
  ref: (hex: string) => `Mã màu ${hex}`,
  refPlaceholder: "Mã màu (vd PANTONE 534 C)",
  white: "Mực trắng",
  spot: "Mực pha",
  special: "Mực đặc biệt (nhũ, dạ quang)",
  inkSwatches: "Mực của thiết kế",
  addInk: "Thêm mực",
} as const;

export const IMAGE_PRINT_LABELS = {
  button: "Cách in ảnh",
  tone: "Kiểu ảnh",
  tones: {
    flat: "Màu đặc (logo, hình phẳng)",
    continuous: "Ảnh chụp, chuyển màu",
    unsure: "Không chắc",
  },
  photoNotAllowed: "Cách in này không in ảnh chuyển màu. Điều phối sẽ xem lại khi duyệt.",
  inks: "Mực ảnh dùng",
  noInks: "Thêm màu vào danh sách mực trước (qua chữ, nét vẽ, nền) rồi đánh dấu ở đây.",
  detecting: "Đang nhận màu ảnh…",
  detected: (count: number) => `Hệ thống nhận ra: màu đặc · ${count} màu`,
  detectedContinuous: "Hệ thống nhận ra: ảnh chụp / chuyển màu",
  detectedHint: "Ước tính từ ảnh — bạn sửa được; Điều phối kiểm lại khi duyệt.",
} as const;
