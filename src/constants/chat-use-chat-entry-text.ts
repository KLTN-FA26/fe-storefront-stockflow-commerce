export const FLOW_TEXT = {
  chatEntryText1: (...values: unknown[]) => "Tin nhắn tối đa " + String(values[0]) + " ký tự.",
} as const;
