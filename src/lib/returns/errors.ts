import { z } from "zod";

import { describeApiError, hasErrorCode } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";

import { EvidenceUploadError, evidenceContentType, refuseEvidence } from "./evidence-upload";

/** Mã `RETURN_*` của BE (`ErrorCode`) — khách đọc tiếng Việt theo mã, không bao giờ đọc `message`. */
const RETURN_MESSAGES: Record<string, string> = {
  NOT_FOUND: "Không tìm thấy đơn hàng hoặc yêu cầu trả hàng này trong tài khoản của Quý khách.",
  RETURN_REQUEST_NOT_FOUND: "Không tìm thấy yêu cầu trả hàng này trong tài khoản của Quý khách.",
  CUSTOMER_NOT_FOUND: "Tài khoản chưa được liên kết với hồ sơ khách hàng.",
  ORDER_CANCELLED: "Đơn hàng đã hủy nên không có hàng để trả.",
  RETURN_ORDER_NOT_DELIVERED: "Đơn chưa giao xong nên chưa thể yêu cầu trả hàng.",
  // Since WF-05 Q-15 the BE sends this only for a closed order; an older BE also for one settled by a return.
  RETURN_ORDER_NOT_RETURNABLE:
    "Đơn này đã đóng hoặc đã tất toán nên không nhận thêm yêu cầu trả hàng. Cần trả thêm, Quý khách nhắn cho chúng tôi.",
  // WF-05 Q-15: the delivery chosen was already settled by a return (a refund was made on it).
  RETURN_SHIPMENT_NOT_RETURNABLE:
    "Hàng của lần giao này đã được trả và hoàn tiền nên không mở thêm yêu cầu được. Quý khách chọn lần giao khác hoặc nhắn cho chúng tôi.",
  RETURN_WINDOW_CLOSED:
    "Đã quá hạn trả hàng, tính từ ngày giao. Nếu lỗi phát hiện muộn, Quý khách nhắn cho chúng tôi.",
  // WF-05 TH-1: đơn giao nhiều lần, mỗi yêu cầu trả hàng gắn với một lần giao đã đến.
  RETURN_SHIPMENT_REQUIRED:
    "Đơn này được giao nhiều lần. Quý khách chọn lần giao có hàng muốn trả, hoặc nhắn cho chúng tôi nếu không thấy lần đó.",
  RETURN_SHIPMENT_NOT_DELIVERED:
    "Lần giao đã chọn chưa thành công nên chưa trả hàng được. Quý khách chọn lần giao đã nhận hàng.",
  // WF-05 BE-23: a parcel of it is being counted at the warehouse; that is goods back already.
  RETURN_RECEIPT_DRAFT_OPEN:
    "Kho đang kiểm đếm một thùng hàng trả của yêu cầu này nên chưa rút được. Quý khách đợi kho xác nhận, hoặc nhắn cho chúng tôi.",
  RETURN_GOODS_PARTLY_RECEIVED:
    "Kho đã nhận một phần hàng trả về nên không thể rút yêu cầu nữa. Chúng tôi sẽ hoàn tiền theo số hàng đã nhận.",
  RETURN_LINE_ALREADY_OPEN:
    "Một mặt hàng đã chọn đang có yêu cầu trả hàng khác chưa xong. Quý khách theo dõi ở yêu cầu đó.",
  RETURN_QUANTITY_EXCEEDED: "Số lượng trả vượt quá số đã giao còn lại của mặt hàng.",
  RETURN_QUANTITIES_INVALID: "Quý khách chọn ít nhất một mặt hàng và số lượng hợp lệ.",
  // Chốt 2026-12-05: cổng nhận trả theo thùng nguyên với dòng đặt theo thùng; phần lẻ qua Sales.
  RETURN_QUANTITY_NOT_WHOLE_CARTONS:
    "Hàng được trả theo thùng nguyên. Quý khách chọn số thùng, hoặc nhắn cho chúng tôi để trả phần lẻ.",
  RETURN_CUSTOM_ITEM_NOT_DEFECTIVE:
    "Hàng in theo thiết kế của Quý khách chỉ trả được khi có lỗi: lỗi in, sai mẫu, hỏng khi vận chuyển hoặc giao sai.",
  RETURN_REASON_NOT_ACCEPTED:
    "Lý do này không được nhận trả hàng. Quý khách chọn lý do khác hoặc nhắn cho chúng tôi.",
  RETURN_CUSTOMER_NOT_ACTIVE:
    "Tài khoản chưa ở trạng thái hoạt động. Quý khách nhắn cho chúng tôi để được mở yêu cầu trả hàng.",
  RETURN_INVALID_TRANSITION:
    "Yêu cầu trả hàng vừa chuyển sang bước khác nên không thực hiện được. Trang đã được cập nhật.",
  RETURN_EVIDENCE_LIMIT_REACHED: "Yêu cầu đã có đủ số ảnh tối đa.",
  // Sales duyệt lỗi dựa trên ảnh: cần ít nhất một ảnh của vấn đề.
  RETURN_EVIDENCE_REQUIRED:
    "Yêu cầu cần ít nhất một ảnh chụp lỗi trước khi được duyệt. Quý khách thêm ảnh ở trang yêu cầu.",
  // 17 BR-18: hàng của yêu cầu đã duyệt phải gửi về kho trước khi hoàn tiền.
  RETURN_GOODS_REQUIRED:
    "Hàng cần được gửi về kho trước khi hoàn tiền. Quý khách ghi số RMA lên từng thùng khi gửi.",
  RATE_LIMITED: "Thao tác quá nhanh. Quý khách đợi một lát rồi thử lại.",
  CONFLICT:
    "Yêu cầu vừa thay đổi ở nơi khác nên chưa thực hiện được. Quý khách tải lại trang rồi thử lại.",
  PAYLOAD_TOO_LARGE: "Ảnh lớn hơn 15 MB hoặc quá nhiều điểm ảnh.",
  UNSUPPORTED_MEDIA_TYPE: "Chỉ nhận ảnh JPEG, PNG hoặc WebP.",
  // The requestId of this form already opened a return on another order: a new form gets a new one.
  IDEMPOTENCY_KEY_REUSED:
    "Mã gửi của biểu mẫu này đã dùng cho một yêu cầu khác. Quý khách tải lại trang rồi gửi lại.",
  // Mở yêu cầu: lý do "Khác" mà không mô tả, hay mô tả quá dài (BE `ReturnRequest.open`).
  VALIDATION_FAILED:
    "Thông tin gửi đi chưa hợp lệ. Lý do Khác cần có mô tả, và mô tả dài tối đa 2000 ký tự.",
  FORBIDDEN:
    "Tài khoản này không có quyền thực hiện thao tác trả hàng. Quý khách nhắn cho chúng tôi để được hỗ trợ.",
  OPTIMISTIC_LOCK: "Yêu cầu vừa được cập nhật. Trang đã tải lại thông tin mới nhất.",
};

export const describeReturnError = (error: unknown) => describeApiError(error, RETURN_MESSAGES);

/** Các mã chung mà với một ảnh nghĩa khác với khi mở yêu cầu (BE `StagedUploads`). */
const EVIDENCE_MESSAGES: Record<string, string> = {
  VALIDATION_FAILED: "Ảnh chưa tải lên trọn vẹn. Bấm Thử lại để tải lại ảnh.",
  NOT_FOUND: "Phiên tải ảnh đã hết hạn. Bấm Thử lại để tải lại ảnh.",
  CONFLICT: "Ảnh đang được xử lý. Quý khách đợi một lát rồi thử lại.",
  RETURN_INVALID_TRANSITION:
    "Yêu cầu đã sang bước không nhận thêm ảnh. Ảnh chỉ thêm được khi chờ duyệt hoặc chờ gửi hàng về.",
  RETURN_EVIDENCE_LIMIT_REACHED: "Yêu cầu đã có đủ số ảnh tối đa nên không nhận thêm ảnh này.",
};

/**
 * Lỗi của một ảnh khi tải lên (`uploadEvidencePhoto`): theo mã BE như mọi lỗi trả hàng; lỗi của kho
 * đối tượng (không phải phản hồi BE) nói theo bước hỏng.
 */
export function describeEvidenceError(error: unknown): string {
  if (!(error instanceof EvidenceUploadError)) return describeReturnError(error);
  const failure = error.failure;
  if (failure instanceof ApiError || failure instanceof z.ZodError) {
    return describeApiError(failure, { ...RETURN_MESSAGES, ...EVIDENCE_MESSAGES });
  }
  if (error.stage === "hashing") return "Không đọc được tệp ảnh trên máy. Quý khách chọn lại ảnh.";
  if (error.stage === "uploading") {
    return "Chưa tải được ảnh lên. Quý khách kiểm tra mạng rồi thử lại.";
  }
  return "Chưa gắn được ảnh vào yêu cầu. Quý khách thử lại.";
}

/**
 * Mở yêu cầu bị từ chối vì điều kiện trả hàng đã đổi kể từ lúc mở form (hạn, số còn trả được, yêu
 * cầu khác vừa mở, tài khoản): đơn phải được tải lại để form hiện số mới.
 */
const ELIGIBILITY_CODES: ReadonlySet<string> = new Set([
  "RETURN_WINDOW_CLOSED",
  "RETURN_ORDER_NOT_RETURNABLE",
  "RETURN_ORDER_NOT_DELIVERED",
  "RETURN_CUSTOMER_NOT_ACTIVE",
  "RETURN_SHIPMENT_REQUIRED",
  "RETURN_SHIPMENT_NOT_DELIVERED",
  "RETURN_SHIPMENT_NOT_RETURNABLE",
  "RETURN_QUANTITY_EXCEEDED",
  "RETURN_LINE_ALREADY_OPEN",
]);

export const isReturnEligibilityChange = (error: unknown) =>
  error instanceof ApiError && ELIGIBILITY_CODES.has(error.code);

export const isReturnNotFound = (error: unknown) =>
  hasErrorCode(error, "NOT_FOUND") || hasErrorCode(error, "RETURN_REQUEST_NOT_FOUND");

/**
 * Vì sao một tệp không được chọn làm ảnh vấn đề (kiểm như BE `FileCategory.RETURN_EVIDENCE`); null:
 * nhận. Video chưa được BE nhận cho yêu cầu trả hàng nên nói thẳng, không đổi đuôi tệp hộ khách.
 */
export function describeEvidenceRefusal(file: File): string | null {
  const refusal = refuseEvidence(file);
  if (refusal === null) return null;
  if (refusal === "size") return "lớn hơn 15 MB hoặc tệp rỗng";
  return evidenceContentType(file).startsWith("video/")
    ? "chưa nhận video cho yêu cầu trả hàng, Quý khách chụp ảnh thay"
    : "chỉ nhận ảnh JPEG, PNG hoặc WebP";
}
