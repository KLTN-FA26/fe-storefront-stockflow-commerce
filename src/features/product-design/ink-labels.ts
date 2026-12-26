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

/** Printing in one ink: the whole design, or one image of it. */
export const ONE_INK_LABELS = {
  colours: "Số màu in",
  many: "Nhiều màu",
  one: "1 màu",
  oneHint: "In cả thiết kế bằng một màu mực. Màu cũ vẫn được giữ, chọn lại Nhiều màu là có ngay.",
  manyHint: "Mỗi chi tiết giữ màu của nó.",
  ink: "Màu mực",
  bare: "Để trống, màu giấy",
  onlyInk: "Thiết kế đang in 1 màu. Muốn đổi màu mực thì chỉnh ở Số màu in.",
  coveredGround: "In 1 màu trên giấy này không có mực trắng: nền màu sẽ che hết chữ và hình.",
  noBase: "Không có miếng lót khi in 1 màu trên giấy này.",
  noOutline: "Không có viền chữ khi in 1 màu trên giấy này.",
  amount: "Độ đậm",
  inverse: "Đảo màu",
  fixImage: "In ảnh này 1 màu",
  fixDesign: "In cả thiết kế 1 màu",
  failed: "Chưa lưu được ảnh 1 màu.",
  retry: "Thử lại",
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
