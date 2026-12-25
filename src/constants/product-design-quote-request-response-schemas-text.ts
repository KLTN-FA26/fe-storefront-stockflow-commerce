export const FLOW_TEXT = {
  quoteRequestResponseSchemasText1: "Ngày giao không hợp lệ.",
  quoteRequestResponseSchemasText2: (...values: unknown[]) =>
    "Số thùng từ 1 đến " + String(values[0]) + ".",
  quoteRequestResponseSchemasText3: "Ngày giao mong muốn phải từ hôm nay trở đi.",
  quoteRequestResponseSchemasText4: "Nhập số thùng mong muốn.",
  quoteRequestResponseSchemasText5: "Số thùng là số nguyên.",
  quoteRequestResponseSchemasText6: "Chọn ít nhất một bản thiết kế.",
} as const;
