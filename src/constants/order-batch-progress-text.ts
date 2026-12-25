/** The order's progress by delivery batch (BE OrderProgressService.CustomerStageView). */
export const ORDER_BATCH_PROGRESS_TEXT = {
  heading: "Tiến độ theo đợt",
  /** An order that goes out in one delivery has no batches to tell apart. */
  headingOne: "Các mốc của đơn",
  loading: "Đang tải tiến độ",
  stepsLabel: (batch: string) => `Tiến độ ${batch}`,
  wholeOrder: "đơn hàng",
  batch: (seq: number) => `Đợt ${seq}`,
  late: "Trễ hạn",
  yourTurn: "Chờ Quý khách",
  expected: (day: string) => `Dự kiến ${day}`,
  stages: {
    CONTRACT: "Hợp đồng",
    PAYMENT: "Thanh toán",
    PREPARING: "Chuẩn bị hàng",
    SHIPPING: "Vận chuyển",
    DELIVERED: "Đã giao",
    UNKNOWN: "Đang cập nhật",
  },
} as const;
