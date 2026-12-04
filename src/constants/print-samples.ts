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
  /** Thumbnails a chat card shows per SKU before "+N". */
  cardThumbs: 4,
  /** A view link is short-lived; ask again well before it runs out. */
  linkStaleMs: 60_000,
  zoomLevels: [1, 2, 3] as readonly number[],
} as const;

export const PRINT_SAMPLE_LABELS = {
  pageTitle: "Duyệt mẫu in",
  pageSubtitle:
    "Xem ảnh, video mẫu in của từng sản phẩm rồi duyệt hoặc yêu cầu in lại. Mẫu chờ bạn hiện trước.",
  navLabel: "Duyệt mẫu in",
  navDescription: "Ảnh mẫu in chờ bạn duyệt",
  navBadge: (count: number) => `${count} lần mẫu chờ bạn duyệt`,
  listLabel: "Các lần mẫu in",
  pagination: "Phân trang mẫu in",
  backToList: "Tất cả mẫu in",
  backToAccount: "Về tài khoản",
  roundTitle: (roundNo: number) => `Mẫu in lần ${roundNo}`,
  status: {
    WAITING: "Chờ bạn duyệt",
    NEEDS_MEDIA: "Đang chờ ảnh mẫu",
    APPROVED: "Đã duyệt",
    REPRINT_REQUESTED: "Đã yêu cầu in lại",
    unknown: "Mẫu in",
  },
  pendingSkus: (count: number) => `Còn ${count} sản phẩm chờ bạn trả lời`,
  openedAt: "Gửi mẫu lúc",
  forOrder: (orderNumber: string) => `Cho đơn ${orderNumber}`,
  physicalSampleSentOn: "Mẫu thật gửi ngày",
  answeredAt: "Bạn trả lời lúc",
  viewAndApprove: "Xem và duyệt mẫu",
  viewSamples: "Xem mẫu",
  viewOrder: "Xem đơn hàng",
  viewOrderNumber: (orderNumber: string) => `Xem đơn ${orderNumber}`,
  generalMedia: "Ảnh chung",
  generalMediaHint: "Ảnh, video chụp chung cho cả lần mẫu này.",
  noMedia: "Chưa có ảnh mẫu cho sản phẩm này. Điều phối sản xuất sẽ gửi ảnh trước khi bạn duyệt.",
  skuCode: "Mã",
  approve: "Duyệt mẫu",
  reprint: "Yêu cầu in lại",
  noteLabel: "Điểm cần in lại (bắt buộc)",
  notePlaceholder: "Ví dụ: màu logo đậm hơn, chữ to hơn…",
  noteRequired: "Vui lòng ghi rõ điểm cần in lại.",
  noteTooLong: (max: number) => `Ghi chú tối đa ${max} ký tự.`,
  chooseOne: "Hãy chọn Duyệt mẫu hoặc Yêu cầu in lại cho ít nhất một sản phẩm.",
  duplicateSku: "Mỗi sản phẩm chỉ trả lời một lần.",
  answered: {
    APPROVED: "Đã duyệt",
    REPRINT_REQUESTED: "Đã yêu cầu in lại",
    other: "Đã trả lời",
  },
  yourNote: "Ghi chú của bạn",
  submit: "Gửi trả lời",
  submitting: "Đang gửi...",
  confirmTitle: "Gửi trả lời mẫu in?",
  confirmApproved: "Duyệt",
  confirmReprint: "In lại",
  confirmPending: (count: number) => `${count} sản phẩm chưa chọn vẫn chờ bạn trả lời sau.`,
  confirmWarning:
    "Sản phẩm đã duyệt sẽ được in hàng loạt theo mẫu, không đổi thiết kế được. Trả lời đã gửi không sửa được.",
  confirmSend: "Gửi trả lời",
  confirmBack: "Xem lại",
  sent: "Đã gửi trả lời mẫu in",
  sendError: "Chưa gửi được trả lời",
  allApprovedTitle: "Bạn đã duyệt tất cả mẫu",
  allApprovedBody: "Đơn vị sản xuất bắt đầu in hàng loạt. Bạn theo dõi tiến độ trong đơn hàng.",
  reprintBody: "Điều phối sản xuất sẽ gửi ảnh mẫu in lại theo ghi chú của bạn tại đây.",
  closedBody: "Lần mẫu này không còn chờ trả lời.",
  earlierRounds: "Các lần mẫu trước",
  emptyTitle: "Chưa có mẫu in nào",
  emptyBody: "Khi đơn vị sản xuất in mẫu cho đơn hàng của bạn, ảnh mẫu sẽ hiện ở đây để bạn duyệt.",
  loadError: "Không tải được mẫu in",
  roundNotFound: "Không tìm thấy lần mẫu in này, hoặc mẫu không thuộc tài khoản của bạn.",
  retry: "Thử lại",
  gallery: {
    title: (name: string) => `Ảnh mẫu: ${name}`,
    position: (index: number, total: number) => `${index}/${total}`,
    previous: "Ảnh trước",
    next: "Ảnh sau",
    zoomIn: "Phóng to",
    zoomOut: "Thu nhỏ",
    close: "Đóng",
    loading: "Đang tải ảnh…",
    failed: "Không tải được ảnh này.",
    open: (label: string) => `Mở ${label}`,
    video: "Video",
    /** UX round 3, K12: "Ảnh 2 · Ly giấy 12oz", never the upload's file name. */
    item: (video: boolean, position: number, title: string) =>
      `${video ? "Video" : "Ảnh"} ${position} · ${title}`,
    more: (count: number) => `+${count}`,
  },
  card: {
    eyebrow: "Duyệt mẫu in",
    hint: "Duyệt từng sản phẩm ngay tại đây, hoặc mở trang mẫu in để xem ảnh lớn.",
    approveSku: "Duyệt",
    reprintSku: "In lại",
    reprintRound: "In lại mẫu",
    approveTitle: (name: string) => (name ? `Duyệt mẫu ${name}?` : "Duyệt mẫu?"),
    approveDescription: "Sau khi duyệt sẽ in hàng loạt theo mẫu này, không đổi thiết kế được.",
    /** A card posted before D137 is answered as one round: "lần N". */
    wholeRound: (roundNo: number | null | undefined) => (roundNo ? `lần ${roundNo}` : ""),
    reprintTitle: (name: string) => `Yêu cầu in lại ${name}`,
    reprintDescription:
      "Điều phối sản xuất sẽ gửi ảnh mẫu in lại theo ghi chú của bạn trong cuộc trò chuyện này.",
    reprintConfirm: "Gửi yêu cầu in lại",
  },
} as const;

/** Refusals of the sample endpoints the FE words itself (the rest: the BE's Vietnamese `message`). */
export const PRINT_SAMPLE_MESSAGE_BY_CODE: Record<string, string> = {
  SAMPLE_ROUND_ANSWERED: "Sản phẩm này đã được trả lời. Trang đã tải lại kết quả mới nhất.",
  SAMPLE_ROUND_NOT_FOUND: PRINT_SAMPLE_LABELS.roundNotFound,
  SAMPLE_ROUND_LINE_NOT_FOUND: "Sản phẩm không còn trong lần mẫu này. Vui lòng tải lại trang.",
  SAMPLE_ROUND_LINE_NO_MEDIA: "Sản phẩm chưa có ảnh mẫu nên chưa trả lời được.",
  PRODUCTION_ORDER_STATUS_INVALID: "Lần mẫu này không còn chờ trả lời.",
};
