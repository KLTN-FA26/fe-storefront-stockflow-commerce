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
  totalHint: "Số tính vào báo giá, chưa gồm VAT; VAT được cộng ở tổng báo giá.",
  distance: "Quãng đường",
  km: (km: string) => `${km} km`,
  bandByHand:
    "Không đo được quãng đường tới địa chỉ giao, nên Sale chọn mức giá theo khoảng cách cho bạn.",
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
  adjusted:
    "Sale đã chốt phí vận chuyển khác với cách tính theo bảng giá; số tính vào báo giá là số ở trên.",
  rounding:
    "Các số theo đợt chỉ để bạn thấy cách tính; chúng có thể lệch vài đồng do làm tròn so với phí tính vào báo giá và phí trên hoá đơn.",
  /** Item 11: the surcharges per carton are rounded up, so the fee charged is a little above the policy's. */
  roundingUp: (difference: string) =>
    `Phí vận chuyển được chia theo thể tích cho từng thùng và làm tròn lên mỗi thùng, nên số bạn trả cao hơn cách tính theo bảng giá ${difference}.`,
  unmeasured: (skus: string) =>
    `Chưa đo được thể tích thùng của: ${skus}. Phí của các mã này chưa có trong cách tính.`,
  /** INCOMPLETE: the SKUs Sales are completing, without a figure. */
  completing: (skus: string) => `Mã đang chờ bổ sung kích thước thùng: ${skus}.`,
  notPriced: {
    NO_ORIGIN: "Chưa chọn kho xuất hàng nên chưa tính được phí vận chuyển theo quãng đường.",
    NO_DESTINATION:
      "Địa chỉ giao chưa xác định được vị trí nên chưa tính được phí vận chuyển theo quãng đường.",
    UNAVAILABLE:
      "Chưa đo được quãng đường tới địa chỉ giao. Phí vận chuyển (nếu có) do Sale báo trong các khoản phí.",
    NOTHING_ESTIMABLE:
      "Chưa có thùng hàng nào đo được thể tích nên chưa tính được phí vận chuyển theo bảng giá.",
    INCOMPLETE:
      "Sale đang bổ sung kích thước thùng nên phí vận chuyển chưa tính xong. Phí sẽ có trong báo giá Sale gửi lại.",
    UNKNOWN: "Chưa có chi tiết cách tính phí vận chuyển.",
  },
} as const;
