// Words of the ink list and the image's colours (FE-02 §A4, SF-3).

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
  empty: "Chưa có màu nào. Màu của chữ, hình, nét vẽ, nền và ảnh sẽ tự vào danh sách này.",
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

/** What the system read in an image (docs 12 BR-05): shown, never asked. */
export const IMAGE_COLOUR_LABELS = {
  reading: "Đang đọc màu ảnh…",
  unread: "Chưa đọc được màu ảnh, Điều phối sẽ kiểm tra",
  colours: (count: number) =>
    count === 0 ? "Ảnh này không có màu in" : `Ảnh này dùng ${count} màu`,
  estimate: (count: number) => `Ảnh này dùng khoảng ${count} màu (ước tính)`,
  photo: "Ảnh chụp hoặc chuyển màu, in bằng 4 màu",
  photoRefused: "Ảnh chụp hoặc chuyển màu, cách in này không in được",
  whiteBackground: ", có nền trắng",
} as const;
