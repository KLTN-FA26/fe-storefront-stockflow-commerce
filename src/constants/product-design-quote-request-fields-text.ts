export const FLOW_TEXT = {
  quoteRequestFieldsText1: (...values: unknown[]) => "1 thùng = " + String(values[0]) + " cái",
  quoteRequestFieldsText2: (...values: unknown[]) =>
    " · " + String(values[0]) + " = " + String(values[1]) + " cái",
} as const;
