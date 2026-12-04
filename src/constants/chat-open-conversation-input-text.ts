export const FLOW_TEXT = {
  openConversationInputText1: "Liên kết thiếu thông tin cần trao đổi.",
  openConversationInputText2: (...values: unknown[]) =>
    "Tin nhắn tối đa " + String(values[0]) + " ký tự.",
} as const;
