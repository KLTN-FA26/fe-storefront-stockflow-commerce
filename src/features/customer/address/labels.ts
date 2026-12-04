/** Customer-facing wording of the address suggestions (kltn-docs 18 BR-13). */
export const ADDRESS_GEO_LABELS = {
  // BR-13: the neutral status line under the street field — never an error.
  located: "Đã xác định vị trí trên bản đồ",
  notLocated: "Chưa xác định vị trí trên bản đồ",
  suggestions: "Gợi ý địa chỉ",
  /** Under the map of a shipping address: tap the map (or drag the pin) to set the spot. */
  mapHint: "Chạm để ghim",
} as const;

/** The street field that offers the suggestions. */
export const ADDRESS_LINE1_FIELD = {
  label: "Số nhà, tên đường",
  placeholder: "Ví dụ: 12 Nguyễn Huệ",
} as const;
