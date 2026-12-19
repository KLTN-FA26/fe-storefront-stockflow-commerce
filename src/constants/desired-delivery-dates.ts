/**
 * Kế hoạch 2 §C (04/12): the customer may suggest several delivery dates when asking a quote. The
 * dates are a hint to Sales only; the binding schedule is the contract's (BE `desiredDeliveryDates`,
 * 0..20, no duplicates, ascending, not before today).
 */
export const MAX_DESIRED_DELIVERY_DATES = 20;

/**
 * Below this the switch means nothing: one date is the single field.
 * ASSUMPTION (kế hoạch 2 §C): "giao nhiều đợt" asks two dates at least; the BE takes 0..20.
 */
export const MIN_DESIRED_DELIVERY_DATES = 2;

/** HOP-DONG-API 18/12 §10: the customer may say how many deliveries they want (optional, 1..20). */
export const MAX_DESIRED_BATCH_COUNT = 20;

export const DESIRED_DATES_LABELS = {
  multiple: "Tôi muốn giao nhiều đợt",
  /** The dates are a hint to Sales only; the binding schedule is the contract's. */
  hint: "Gợi ý",
  listLegend: "Ngày giao mong muốn của từng đợt",
  batch: (seq: number) => `Đợt ${seq}`,
  add: "Thêm đợt giao",
  remove: (seq: number) => `Bỏ đợt ${seq}`,
  missing: "Chọn ngày giao cho đợt này",
  duplicate: "Ngày này trùng với một đợt khác",
  tooFew: `Giao nhiều đợt cần ít nhất ${MIN_DESIRED_DELIVERY_DATES} ngày`,
  tooMany: `Tối đa ${MAX_DESIRED_DELIVERY_DATES} đợt giao`,
  /** The optional batch count while one date (or none) is asked; with several dates it is their count. */
  batchCount: "Số đợt giao mong muốn",
  batchCountRange: `Nhập số đợt từ 1 đến ${MAX_DESIRED_BATCH_COUNT}`,
  /** Read back: "Giao 3 đợt". */
  batchCountOnly: (count: number) => `Giao ${count} đợt`,
  /** "Giao 3 đợt: 10/12/2026, 20/12/2026, 05/01/2027". */
  batches: (count: number, dates: string) => `Giao ${count} đợt: ${dates}`,
} as const;

/** A batch whose window is one day (kế hoạch 2 §B): delivered any day up to and including it. */
export const DELIVER_BY_LABEL = (date: string) => `Giao chậm nhất ${date}`;
