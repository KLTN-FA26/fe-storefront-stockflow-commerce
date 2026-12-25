/**
 * Print samples the customer approves per SKU (BE CustomerProductionSampleController, owner decision D137;
 * kltn-docs 13 §4.3 step 5, 16 §4.5). The client prefixes `/api`, the rewrite adds `/v1`.
 */
const enc = encodeURIComponent;
const base = "/customer/production-samples";

export const PRINT_SAMPLE_API = {
  base,
  /** Production orders waiting for the customer's answer (not paged): the navigation's badge. */
  awaiting: base,
  /** Every production order with sample rounds, waiting first (`page` zero-based, `size`). */
  rounds: `${base}/rounds`,
  /** One round, with its production order's other rounds. */
  round: (roundId: string) => `${base}/${enc(roundId)}`,
  /** D137: `{ answers: [{ productionOrderLineId, answer, note }] }`, each SKU once. */
  answers: (roundId: string) => `${base}/${enc(roundId)}/answers`,
  /** A short-lived link to one photo or video of the round. */
  mediaLink: (roundId: string, mediaId: string) =>
    `${base}/${enc(roundId)}/media/${enc(mediaId)}/view-url`,
} as const;

/** The two answers a customer gives a SKU (BE `SampleRound.Result`). */
export const PRINT_SAMPLE_ANSWERS = ["APPROVED", "REPRINT_REQUESTED"] as const;

/** The round's own status (BE `RoundResponse.status`). */
export const PRINT_SAMPLE_ROUND_STATUS = {
  WAITING: "WAITING",
  NEEDS_MEDIA: "NEEDS_MEDIA",
  APPROVED: "APPROVED",
  REPRINT_REQUESTED: "REPRINT_REQUESTED",
} as const;

export const PRINT_SAMPLE_CONFIG = {
  pageSize: 10,
  /** BE `SkuAnswer.note` / `ReprintRequest.note`: at most 500 characters. */
  noteMax: 500,
  /** A view link is short-lived; ask again well before it runs out. */
  linkStaleMs: 60_000,
  zoomLevels: [1, 2, 3] as readonly number[],
} as const;

/** What more than one place says of a sample: the pages, the chat's card, the navigation and the notices. */
export const PRINT_SAMPLE_LABELS = {
  navLabel: "Duyệt mẫu in",
  navBadge: (count: number) => `${count} mẫu in chờ Quý khách duyệt`,
  roundTitle: (roundNo: number) => `Mẫu in lần ${roundNo}`,
  status: {
    WAITING: "Chờ Quý khách duyệt",
    NEEDS_MEDIA: "Chúng tôi đang chụp ảnh mẫu",
    APPROVED: "Đã duyệt",
    REPRINT_REQUESTED: "Đã yêu cầu in lại",
    unknown: "Mẫu in",
  },
  physicalSampleSentOn: "Mẫu thật gửi ngày",
  generalMedia: "Ảnh chung",
  approve: "Duyệt mẫu",
  reprint: "Yêu cầu in lại",
  noteLabel: "Điểm cần in lại (bắt buộc)",
  noteRequired: "Vui lòng ghi rõ điểm cần in lại.",
  noteTooLong: (max: number) => `Ghi chú tối đa ${max} ký tự.`,
  chooseOne: "Quý khách trả lời ít nhất một mặt hàng.",
  duplicateSku: "Mỗi mặt hàng chỉ trả lời một lần.",
  answered: {
    APPROVED: "Đã duyệt",
    REPRINT_REQUESTED: "Đã yêu cầu in lại",
    other: "Đã trả lời",
  },
  yourNote: "Ghi chú của Quý khách",
  submitting: "Đang gửi...",
  confirmBack: "Xem lại",
  sent: "Đã gửi trả lời mẫu in",
  loadError: "Chưa tải được mẫu in",
  roundNotFound: "Không tìm thấy lần mẫu in này, hoặc mẫu không thuộc tài khoản của Quý khách.",
  gallery: {
    title: (name: string) => `Ảnh mẫu: ${name}`,
    position: (index: number, total: number) => `${index}/${total}`,
    previous: "Ảnh trước",
    next: "Ảnh sau",
    zoomIn: "Phóng to",
    zoomOf: (label: string) => `Phóng to ${label}`,
    zoomOut: "Thu nhỏ",
    close: "Đóng",
    loading: "Đang tải ảnh…",
    failed: (video: boolean) => `Chưa tải được ${video ? "video" : "ảnh"} này.`,
    again: "Thử lại",
    open: (label: string) => `Mở ${label}`,
    video: "Video",
    /** UX round 3, K12: "Ảnh 2 · Ly giấy 12oz", never the upload's file name. */
    item: (video: boolean, position: number, title: string) =>
      `${video ? "Video" : "Ảnh"} ${position} · ${title}`,
    more: (count: number) => `+${count}`,
  },
  card: {
    approveTitle: (name: string) => (name ? `Duyệt mẫu ${name}?` : "Duyệt mẫu?"),
    approveDescription: "Duyệt rồi không đổi được.",
    /** A card posted before D137 is answered as one round: "lần N". */
    wholeRound: (roundNo: number | null | undefined) => (roundNo ? `lần ${roundNo}` : ""),
    reprintTitle: (name: string) => `Yêu cầu in lại ${name}`,
    reprintConfirm: "Gửi yêu cầu in lại",
  },
} as const;

/** Refusals of the sample endpoints the FE words itself (the rest: the BE's Vietnamese `message`). */
export const PRINT_SAMPLE_MESSAGE_BY_CODE: Record<string, string> = {
  SAMPLE_ROUND_ANSWERED: "Mặt hàng này đã được trả lời. Trang đã tải lại kết quả mới nhất.",
  SAMPLE_ROUND_NOT_FOUND: PRINT_SAMPLE_LABELS.roundNotFound,
  SAMPLE_ROUND_LINE_NOT_FOUND:
    "Mặt hàng không còn trong lần mẫu này. Quý khách tải lại trang giúp chúng tôi.",
  SAMPLE_ROUND_LINE_NO_MEDIA: "Mặt hàng chưa có ảnh mẫu nên chưa trả lời được.",
  PRODUCTION_ORDER_STATUS_INVALID: "Lần mẫu này không còn chờ trả lời.",
};
