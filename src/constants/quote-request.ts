/** Flow audit 2026-12-03: customer quote requests and revisions. */
export const QUOTE_REQUEST_LABELS = {
  address: "Địa chỉ giao hàng",
  defaultAddress: "Địa chỉ giao hàng mặc định",
  noAddress: "Bạn chưa có địa chỉ giao hàng. Có thể bổ sung trong sổ địa chỉ.",
  addressError: "Không tải được sổ địa chỉ. Vui lòng thử lại.",
  addressInvalid: "Địa chỉ giao hàng không còn hợp lệ. Hãy chọn lại địa chỉ trong sổ địa chỉ.",
  retry: "Thử lại",
  checking: "Đang kiểm tra yêu cầu…",
  optionsError: "Không kiểm tra được yêu cầu báo giá. Vui lòng thử lại.",
  alreadyAsked: "Thiết kế đã được yêu cầu báo giá. Hãy chọn cách xử lý cho từng bản.",
  choose: "Chọn cách xử lý",
  request: "Yêu cầu đang mở",
  quote: "Báo giá đang làm",
  supplement: "Báo giá bổ sung",
  signed: "Hợp đồng đã ký",
  editReplacement: "Khi sửa yêu cầu, số thùng nhập sẽ thay số thùng hiện tại.",
  existingDesign: (design: string, project: string) =>
    `${design} đã có trong yêu cầu báo giá đang mở của dự án ${project}. Hãy chọn đổi hoặc cộng số thùng trước khi gửi lại.`,
  sameAddress:
    "Mỗi địa chỉ chỉ có một yêu cầu đang mở. Hãy đổi hoặc cộng thêm số thùng vào yêu cầu này.",
  /**
   * ALREADY_QUOTED_AS_ASKED (audit round 2 Q12b): the design is on a live quote (or an unsigned
   * order) with exactly the cartons asked, so asking again changes nothing; a separate quote is the
   * one thing left to ask for.
   */
  alreadyQuotedAsAsked: (where: string, number: string | null | undefined) =>
    `Thiết kế này đã có trong ${where === "SUPPLEMENT" ? "đơn" : "báo giá"} ${number ?? "đang làm"} với đúng số thùng bạn nhập, nên gửi lại không thay đổi gì. Nếu bạn cần một báo giá riêng, hãy chọn «Báo giá riêng».`,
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
  revisingListHint: "Báo giá đang được chỉnh sửa. Sale sẽ gửi bản mới.",
  revising: "Sale đang sửa báo giá",
  beingRevised: "Sale đang sửa báo giá này, vui lòng chờ bản mới.",
} as const;
