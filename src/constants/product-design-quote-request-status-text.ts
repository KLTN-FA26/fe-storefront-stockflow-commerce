export const FLOW_TEXT = {
  quoteRequestStatusText1: "Đang chờ báo giá",
  quoteRequestStatusText2: "Đã đóng",
  quoteRequestStatusText3: "Đã có báo giá",
  quoteRequestStatusText4: "Sale đang soạn báo giá",
  quoteRequestStatusText5: "Xem báo giá",
  quoteRequestStatusText6: (...values: unknown[]) => "" + String(values[0]) + " thùng",
  quoteRequestStatusText7: "Chưa chọn",
  quoteRequestStatusText8: "Ngày giao mong muốn chung của dự án (không bắt buộc)",
  quoteRequestStatusText9: (...values: unknown[]) =>
    "Yêu cầu của dự án đang có ngày giao " +
    String(values[0]) +
    ". Để trống thì giữ ngày này; chọn ngày khác thì đổi cho cả yêu cầu.",
  quoteRequestStatusText10:
    "Từ hôm nay trở đi, dùng chung cho mọi bản trong yêu cầu. Sale chép ngày này vào báo giá.",
} as const;
