export const FLOW_TEXT = {
  selectorsText1: (...values: unknown[]) => "Trao đổi về " + String(values[0]) + "",
  selectorsText2: "Trao đổi với Sale",
  selectorsText3: "Chưa có tin nhắn",
  selectorsText4: "Tin nhắn đã thu hồi",
  selectorsText5: "Bạn: ",
  selectorsText6: (...values: unknown[]) =>
    "" + String(values[0]) + "Đã gửi file " + String(values[1]) + "",
  selectorsText7: "Đã gửi một thẻ",
  selectorsText8: "Tin nhắn mới",
} as const;
