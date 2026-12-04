export const FLOW_TEXT = {
  quoteRequestInputSchemasText1: (...values: unknown[]) =>
    "Mỗi yêu cầu có tối đa " + String(values[0]) + " bản.",
  quoteRequestInputSchemasText2: "Mỗi thiết kế chỉ chọn một lần trong yêu cầu.",
  quoteRequestInputSchemasText3: "Nhập số thùng mong muốn.",
  quoteRequestInputSchemasText4: "Số thùng là số nguyên dương.",
  quoteRequestInputSchemasText5: (...values: unknown[]) =>
    "Mỗi yêu cầu có tối đa " + String(values[0]) + " bản.",
} as const;
