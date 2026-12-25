/** Flow audit 2026-12-03: customer quote requests and revisions. */
export const QUOTE_REQUEST_LABELS = {
  askQuote: "Yêu cầu báo giá",
  editRequest: "Sửa yêu cầu",
  address: "Địa chỉ giao hàng",
  defaultAddress: "Địa chỉ giao hàng mặc định",
  noAddress: "Chưa có địa chỉ giao hàng.",
  addAddress: "Thêm địa chỉ",
  addressError: "Chưa tải được sổ địa chỉ. Vui lòng thử lại.",
  addressInvalid: "Địa chỉ giao hàng không còn hợp lệ. Hãy chọn lại địa chỉ trong sổ địa chỉ.",
  retry: "Thử lại",
  optionsError: "Không kiểm tra được yêu cầu báo giá. Vui lòng thử lại.",
  /** Fail-open (04/12): quote-options could not be read; the ask is sent and the BE checks it. */
  optionsUnchecked: "Yêu cầu sẽ được kiểm tra khi gửi.",
  alreadyAsked: "Có bản đã được yêu cầu trước đó. Hãy chọn cách xử lý cho từng bản.",
  choose: "Chọn cách xử lý",
  request: "yêu cầu đang mở",
  quote: "báo giá đang làm",
  supplement: "báo giá bổ sung",
  existingDesign: (design: string, project: string) =>
    `${design} đã có trong yêu cầu đang mở của ${project}.`,
  sameAddress: "Mỗi địa chỉ chỉ có một yêu cầu đang mở, nên hãy đổi hoặc cộng số thùng.",
  /**
   * ALREADY_QUOTED_AS_ASKED (audit round 2 Q12b): the design is on a live quote (or an unsigned
   * order) with exactly the cartons asked, so asking again changes nothing; a separate quote is the
   * one thing left to ask for.
   */
  alreadyQuotedAsAsked: (where: string, number: string | null | undefined) =>
    `Đã có trong ${where === "SUPPLEMENT" ? "đơn" : "báo giá"} ${number ?? "đang làm"} với đúng số thùng này.`,
  notApproved: "Chỉ bản đã duyệt mới xin báo giá được.",
  viewQuote: "Xem báo giá",
  separate: "Báo giá riêng",
  replace: "Đổi số thùng thành",
  add: "Cộng thêm",
  cartons: "thùng",
  project: "Dự án",
  allProjects: "Tất cả dự án",
  revising: "Chúng tôi đang sửa báo giá",
  beingRevised: "Chờ bản mới",
} as const;
