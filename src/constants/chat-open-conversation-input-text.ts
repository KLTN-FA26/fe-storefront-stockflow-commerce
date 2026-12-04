export const FLOW_TEXT = {
  openConversationInputText1: "Ngữ cảnh cần cả loại chứng từ và mã chứng từ.",
  openConversationInputText2: (...values: unknown[]) =>
    "Tin nhắn tối đa " + String(values[0]) + " ký tự.",
} as const;
