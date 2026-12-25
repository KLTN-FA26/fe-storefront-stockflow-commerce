// The quote's money per delivery batch (HOP-DONG-API 18/12 §6.7, QUYET-DINH 18/12 "Theo đề xuất"): what each
// batch comes to, marked indicative; the payment plan that binds is the contract's.

export const QUOTE_BATCH_AMOUNTS_TEXT = {
  heading: "Giá trị theo đợt",
  hint: "Dự kiến",
  batch: (batchNo: number) => `Đợt ${batchNo}`,
  batchColumn: "Đợt",
  cartons: "Số thùng",
  goods: "Tiền hàng",
  surcharge: "Phụ phí",
  plateFees: "Phí khuôn",
  tax: "Thuế GTGT",
  total: "Tổng",
} as const;
