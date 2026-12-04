export const FLOW_TEXT = {
  quoteRowCardText1: "Hết hạn hôm nay",
  quoteRowCardText2: (...values: unknown[]) => "Còn " + String(values[0]) + " ngày",
  quoteRowCardText3: (...values: unknown[]) => "" + String(values[0]) + " dòng",
  quoteRowCardText4: "Bản sửa",
  quoteRowCardText5: "Số ",
  quoteRowCardText6: "Hiệu lực đến",
  quoteRowCardText7: "Xem đơn ",
  quoteRowCardText8: "Tổng có VAT ",
  quoteRowCardText9: (...values: unknown[]) => "Xem báo giá " + String(values[0]) + "",
} as const;
