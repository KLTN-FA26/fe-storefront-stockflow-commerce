export const FLOW_TEXT = {
  quoteRequestStatusText1: "Đang chờ báo giá",
  quoteRequestStatusText2: "Đã đóng",
  quoteRequestStatusText3: "Đã có báo giá",
  quoteRequestStatusText4: "Sale đang soạn báo giá",
  quoteRequestStatusText5: "Xem báo giá",
  quoteRequestStatusText6: (...values: unknown[]) => "" + String(values[0]) + " thùng",
  quoteRequestStatusText7: "Chưa chọn",
  quoteRequestStatusText8: "Ngày giao mong muốn (không bắt buộc)",
  quoteRequestStatusText9: (...values: unknown[]) => "Hiện tại: " + String(values[0]),
  /** "Hiện tại: 3 đợt, 10/12/2026–05/01/2027": an add keeps every date of the request, not only the first. */
  quoteRequestStatusText11: (count: number, first: string, last: string) =>
    `Hiện tại: ${count} đợt, ${first}–${last}`,
} as const;
