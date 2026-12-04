// The customer's names for a quote's (and its order's) fee lines (kltn-docs 14 BR-17, BR-20; BE FeeKind),
// and the sentences of the shipping fee's detail (pricing plan 2026-12-03 §2, owner decision Q3: the
// customer sees how the shipping fee was computed). Text only: the amounts are formatted by the caller.

export const QUOTE_FEE_LABEL = {
  PLATE_FEE: "Phí khuôn / bản in",
  SHIPPING_FEE: "Phí vận chuyển",
  // Pricing plan 2026-12-03 §4: a surcharge per carton Sales set on a line, e.g. for a small run.
  CARTON_SURCHARGE: "Phụ phí theo thùng",
  UNKNOWN: "Phí khác",
} as const satisfies Record<string, string>;

/** The heading of a quote's or an order's fee lines. */
export const FEES_HEADING = "Phí";

export const CARTON_SURCHARGE_TEXT = {
  /** "5.000 ₫/thùng × 12 thùng · Đơn nhỏ dưới 20 thùng" */
  perCartonTimes: (perCarton: string, cartons: string, reason: string | null) =>
    `${perCarton}/thùng × ${cartons} thùng${reason ? ` · ${reason}` : ""}`,
  /** "5.000 ₫/thùng · Đơn nhỏ dưới 20 thùng", when the fee does not say its cartons. */
  perCarton: (perCarton: string, reason: string | null) =>
    `${perCarton}/thùng${reason ? ` · ${reason}` : ""}`,
  /** On a line: "Phụ phí 5.000 ₫/thùng · Đơn nhỏ dưới 20 thùng". */
  line: (perCarton: string, reason: string | null) =>
    `Phụ phí ${perCarton}/thùng${reason ? ` · ${reason}` : ""}`,
} as const;

export const SHIPPING_FEE_DETAIL_TEXT = {
  title: "Chi tiết phí vận chuyển",
  total: "Phí vận chuyển",
  totalHint: "Chưa gồm VAT",
  distance: "Quãng đường",
  km: (km: string) => `${km} km`,
  bandByHand: "Giá theo khoảng cách",
  howComputed: "Cách tính theo từng đợt giao",
  batch: (batchNo: number, volume: string) => `Đợt ${batchNo} · ${volume} m³`,
  dropFee: "Phí điểm giao",
  volumeFee: "Phí theo thể tích",
  extraKmFee: "Phí km vượt",
  subtotal: "Cộng",
  minimumApplied: "Áp mức phí tối thiểu",
  batchFee: "Phí đợt",
  /** Item 11: what the offer charges for the batch, from the lines' surcharges per carton. */
  batchCharged: "Bạn trả cho đợt này",
  distanceFee: "Cộng theo bảng giá",
  adjusted: "Phí đã chốt riêng",
  /** Item 11: the surcharges per carton are rounded up, so the fee charged is a little above the policy's. */
  roundingUp: (difference: string) => `Làm tròn lên: +${difference}`,
  unmeasured: (skus: string) => `Chưa đo thể tích: ${skus}`,
  /** INCOMPLETE: the SKUs Sales are completing, without a figure. */
  completing: (skus: string) => `Chờ kích thước thùng: ${skus}`,
  notPriced: {
    NO_ORIGIN: "Chưa chọn kho xuất",
    NO_DESTINATION: "Chưa định vị địa chỉ giao",
    UNAVAILABLE: "Chưa đo được quãng đường",
    NOTHING_ESTIMABLE: "Chưa đo được thể tích",
    INCOMPLETE: "Đang bổ sung kích thước thùng",
    UNKNOWN: "Chưa có chi tiết cách tính phí vận chuyển.",
  },
} as const;
