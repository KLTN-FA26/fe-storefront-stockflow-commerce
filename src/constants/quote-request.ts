/** Flow audit 2026-12-03: customer quote requests and revisions. */
export const QUOTE_REQUEST_LABELS = {
  askQuote: "Yêu cầu báo giá",
  askMore: "Yêu cầu thêm",
  editRequest: "Sửa yêu cầu",
  projectQuotes: "Báo giá của dự án",
  /** Under the designs of a project ask (owner 04/12: notes of 1–3 words). */
  cartonsSuggested: "Số thùng là gợi ý",
  /** A closed project offers its approved designs only. */
  approvedOnly: "Chỉ bản đã duyệt",
  address: "Địa chỉ giao hàng",
  defaultAddress: "Địa chỉ giao hàng mặc định",
  noAddress: "Chưa có địa chỉ giao hàng.",
  addressError: "Không tải được sổ địa chỉ. Vui lòng thử lại.",
  addressInvalid: "Địa chỉ giao hàng không còn hợp lệ. Hãy chọn lại địa chỉ trong sổ địa chỉ.",
  retry: "Thử lại",
  checking: "Đang kiểm tra yêu cầu…",
  optionsError: "Không kiểm tra được yêu cầu báo giá. Vui lòng thử lại.",
  /** Fail-open (04/12): quote-options could not be read; the ask is sent and the BE checks it. */
  optionsUnchecked: "Kiểm tra khi gửi",
  alreadyAsked: "Chọn cách xử lý cho từng bản.",
  choose: "Chọn cách xử lý",
  request: "Yêu cầu đang mở",
  quote: "Báo giá đang làm",
  supplement: "Báo giá bổ sung",
  signed: "Hợp đồng đã ký",
  existingDesign: (design: string, project: string) =>
    `${design} đã có trong yêu cầu đang mở của ${project}.`,
  sameAddress: "Đổi hoặc cộng số thùng",
  /**
   * ALREADY_QUOTED_AS_ASKED (audit round 2 Q12b): the design is on a live quote (or an unsigned
   * order) with exactly the cartons asked, so asking again changes nothing; a separate quote is the
   * one thing left to ask for.
   */
  alreadyQuotedAsAsked: (where: string, number: string | null | undefined) =>
    `Đã có trong ${where === "SUPPLEMENT" ? "đơn" : "báo giá"} ${number ?? "đang làm"} với đúng số thùng này.`,
  notApproved: "Chưa duyệt",
  viewQuote: "Xem báo giá",
  separate: "Báo giá riêng",
  replace: "Đổi số thùng thành",
  add: "Cộng thêm",
  cartons: "thùng",
  currentCartons: "Số thùng hiện tại",
  batchQuote: "Yêu cầu báo giá cùng lượt gửi duyệt",
  sendBatch: "Gửi duyệt kèm yêu cầu báo giá",
  project: "Dự án",
  allProjects: "Tất cả dự án",
  // UX round 3, K13: a quote outside any project is not "old"; say what it is.
  oldQuote: "Không thuộc dự án",
  revisingListHint: "Đang sửa",
  revising: "Sale đang sửa báo giá",
  beingRevised: "Chờ bản mới",
} as const;
