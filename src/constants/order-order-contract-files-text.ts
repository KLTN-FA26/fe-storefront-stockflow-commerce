export const FLOW_TEXT = {
  orderContractFilesText1: "Tải phụ lục hợp đồng",
  orderContractFilesText2: (...values: unknown[]) =>
    "Tải phụ lục hợp đồng " + String(values[0]) + "",
  orderContractFilesText3: "Tải biên bản thanh lý",
  orderContractFilesText4: (...values: unknown[]) =>
    "Tải biên bản thanh lý hợp đồng " + String(values[0]) + "",
  orderContractFilesText5: "Tải bản đã ký",
  orderContractFilesText6: "Tải bản gửi ký",
  orderContractFilesText7: "Tải hợp đồng",
  orderContractFilesText8: "Chat với Sale",
  /** The digitally signed (PAdES) original, next to the copy with the "ĐÃ KÝ" boxes (BE #648). */
  signedOriginal: "Bản gốc ký số",
} as const;
