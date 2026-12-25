/** "Xóa nền ảnh" (docs 12 BR-29): taking a placed image off its plain ground, in the customer's browser. */
export const REMOVE_BACKGROUND_LABELS = {
  title: "Xóa nền ảnh",
  description: "Bỏ phần nền một màu quanh hình. Ảnh gốc vẫn còn, bạn hoàn tác được.",
  reading: "Đang đọc ảnh…",
  preview: "Ảnh sau khi xóa nền",
  strength: "Mức xóa nền",
  strengthHint: "Còn sót nền hoặc bóng đổ thì kéo lên. Hình bị mất chi tiết thì kéo xuống.",
  shadow: "Xóa cả bóng đổ",
  shadowHint: "Tắt đi nếu phần mờ đó là của hình.",
  inside: "Xóa cả nền bên trong hình",
  insideHint: "Ví dụ lỗ của chữ O. Tắt đi nếu phần đó là màu của hình.",
  cancel: "Hủy",
  apply: "Xóa nền",
  applying: "Đang xóa nền…",
  retry: "Thử lại",
  unreadable: "Không tải được ảnh này.",
  noGround:
    "Ảnh này không có nền một màu (ảnh chụp, hoa văn hoặc hình phủ kín mép), nên chưa xóa nền được. Bạn hãy dùng ảnh có nền trơn hoặc nền trong suốt.",
  transparent: "Nền của ảnh này đã trong suốt.",
  nothingLeft: "Mức này xóa hết cả hình, hãy kéo xuống.",
  tooLarge: (maxMb: number) =>
    `Ảnh sau khi xóa nền lớn hơn ${maxMb} MB nên không lưu được. Bạn hãy dùng ảnh gốc nhỏ hơn.`,
  failed: "Không xóa được nền ảnh này. Vui lòng thử lại.",
  changed: "Ảnh này vừa thay đổi nên chưa xóa nền. Hãy mở lại để thử.",
} as const;
