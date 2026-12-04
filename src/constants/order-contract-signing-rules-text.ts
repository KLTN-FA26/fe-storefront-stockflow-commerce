export const FLOW_TEXT = {
  contractSigningRulesText1: "Mã xác thực không đúng. Vui lòng kiểm tra và nhập lại.",
  contractSigningRulesText2: "Mã xác thực đã hết hạn. Vui lòng gửi mã mới.",
  contractSigningRulesText3: "Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau.",
  contractSigningRulesText4: "Hợp đồng không còn ở trạng thái có thể ký. Vui lòng tải lại trang.",
  contractSigningRulesText5: "Đã quá hạn ký. Vui lòng liên hệ Sale để gia hạn.",
  contractSigningRulesText6:
    "File đã ký bị từ chối: chữ ký hoặc nội dung không hợp lệ, hoặc không khớp bản hợp đồng đã gửi. Vui lòng kiểm tra file và liên hệ Sale.",
  contractSigningRulesText7: "Hợp đồng đã thay đổi. Vui lòng tải lại trang trước khi tiếp tục.",
  contractSigningRulesText8: "Trạng thái hiện tại của hợp đồng không cho phép thao tác này.",
  contractSigningRulesText10: "File không có nội dung.",
  contractSigningRulesText11: "File vượt quá 20 MB.",
  contractSigningRulesText12: "File không phải PDF.",
  contractSigningRulesText13: "File PDF được mã hóa hoặc có mật khẩu.",
  contractSigningRulesText14: "Không đọc được file PDF.",
  contractSigningRulesText15: "File không có chữ ký số.",
  contractSigningRulesText16: "Phạm vi chữ ký số không hợp lệ.",
  contractSigningRulesText17: "Không đọc được chữ ký số.",
  contractSigningRulesText18: "Chữ ký thiếu chứng thư số.",
  contractSigningRulesText19: "Nội dung đã thay đổi sau khi ký.",
  contractSigningRulesText20: "Chữ ký số không hợp lệ.",
  contractSigningRulesText21: "Chứng thư số không có hiệu lực tại thời điểm ký.",
  contractSigningRulesText22: "Chữ ký không bao phủ toàn bộ tài liệu.",
  contractSigningRulesText23: "Nội dung không khớp bản hợp đồng đã gửi.",
  contractSigningRulesText24: (...values: unknown[]) =>
    "File đã ký bị từ chối: " + String(values[0]) + " Vui lòng kiểm tra và tải lại file.",
  contractSigningRulesText25: "Chưa thực hiện được. Vui lòng thử lại hoặc liên hệ Sale.",
  contractSigningRulesText26: "Không kết nối được dịch vụ. Vui lòng thử lại.",
  /** 429 CONTRACT_OTP_LOCKED: wrong codes over the revision; only Sales extending the deadline lifts it. */
  contractOtpLocked: "Bạn đã nhập sai mã quá số lần cho phép. Nhắn Sale để gia hạn ký.",
  /** 503 CONTRACT_INSPECTION_BUSY: another signed file is being inspected; a retry later goes through. */
  /** Revision history (BE RevisionView.changeCause): why a revision ended, never the raw BE note. */
  revisionCustomerReason: (reason: string) => `Lý do yêu cầu chỉnh sửa: ${reason}`,
  revisionSupplement: (number: string | null) =>
    number ? `Điều chỉnh theo báo giá bổ sung ${number}` : "Điều chỉnh theo báo giá bổ sung",
  revisionOtherCause: "Phiên bản này đã được điều chỉnh.",
  revisionRequestedAt: (at: string) => `Yêu cầu lúc ${at}`,
  revisionAmendedAt: (at: string) => `Điều chỉnh lúc ${at}`,
  contractInspectionBusy: "Hệ thống đang kiểm tra một file khác, vui lòng thử lại sau ít phút.",
} as const;
