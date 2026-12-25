/**
 * Số tiền phải trả khách và lựa chọn hoàn / giữ làm khoản trừ, như khách đọc (P8 — hợp đồng API P8 §C; kltn-docs 15
 * §4.5 bước 15–16b, §5.2, BR-39; TT-1, TT-11, TT-19). Khách chọn trên thẻ Hoàn tiền của đơn — thẻ "Giao thiếu" chỉ để xem
 * (GT-43).
 */

import { z } from "zod";

import { ApiError } from "@/lib/api/error";

import {
  PAYABLE_CHOICES,
  type CustomerPayable,
  type OrderRefund,
  type PayableChoice,
} from "./schemas";

/** Vì sao bên bán phải trả khách số này — lời khách đọc. */
const SOURCE_TEXT: Readonly<Record<string, string>> = {
  ORDER_CANCELLED: "Hủy đơn",
  REMAINDER_CLOSED: "Đóng phần còn lại của đơn",
  GOODS_RETURNED: "Trả hàng",
  SHIPMENT_RETURNED: "Hàng bị hoàn về kho",
  REDUCTION: "Bớt phần giao thiếu",
  FAILURE_TERMINATION: "Chấm dứt phần đơn sau giao không thành công",
  // GT-44: rút quyết định giao lại hủy phí giao lại; phần khách đã trả thành số phải trả.
  FEE_CANCELLED: "Phí giao lại được hủy",
};
/** Lời khách đọc cho nguồn đã biết; null khi nguồn không nói được gì (vd. khoản trừ ở danh sách chỉ có `SETTLEMENT`). */
export const knownPayableSourceText = (source: {
  sourceLabel?: string | null | undefined;
  sourceKind?: string | null | undefined;
}): string | null =>
  SOURCE_TEXT[source.sourceLabel ?? ""] ?? SOURCE_TEXT[source.sourceKind ?? ""] ?? null;
export const payableSourceText = (payable: Pick<CustomerPayable, "sourceLabel" | "sourceKind">) =>
  knownPayableSourceText(payable) ?? "Số tiền phải trả Quý khách";

export const PAYABLE_TEXT = {
  figures: {
    refundable: "Phải hoàn",
    refunded: "Đã hoàn",
    credited: "Đã chuyển thành khoản trừ",
    remaining: "Còn phải hoàn",
  },
  sent: "Đã ghi nhận lựa chọn của Quý khách",
} as const;

/**
 * Số sẽ giữ làm khoản trừ khi khách chọn: phần nhỏ hơn giữa số tiền này và phần đơn còn phải hoàn (TT-19 — phần đã hoàn
 * không thành khoản trừ). BE tính lại khi ghi.
 */
export const creditableAmount = (
  payable: Pick<CustomerPayable, "amount">,
  refund: Pick<OrderRefund, "remaining">,
) => Math.max(0, Math.min(payable.amount, refund.remaining));

/**
 * Khách chọn được trên cổng: số còn hiệu lực, chưa thành khoản trừ và đơn còn phải hoàn (BE `canChooseCredit`). Chọn
 * "Hoàn tiền" khi chưa chọn không đổi gì về tiền (chưa chọn = hoàn — TT-11), nên chỉ mở chọn khi còn giữ được khoản trừ.
 */
export const canChoosePayable = (
  payable: Pick<CustomerPayable, "cancelled" | "choice" | "canChooseCredit">,
) => !payable.cancelled && payable.choice !== "CREDIT" && payable.canChooseCredit;

/** Câu về lựa chọn hiện tại của số tiền (TT-11: chưa chọn = hoàn). `money` định dạng tiền theo đơn. */
export function payableStandingText(
  payable: Pick<
    CustomerPayable,
    "cancelled" | "choice" | "choiceSource" | "creditCode" | "creditedAmount"
  >,
  money: (amount: number) => string,
): string {
  if (payable.cancelled) return "Số tiền này không còn phải trả cho Quý khách.";
  if (payable.choice === "CREDIT") {
    const kept = payable.creditedAmount != null ? ` ${money(payable.creditedAmount)}` : "";
    const code = payable.creditCode ? ` (mã ${payable.creditCode})` : "";
    return `Đã giữ${kept} làm khoản trừ${code}. Muốn đổi lại thành hoàn tiền, Quý khách nhắn cho chúng tôi.`;
  }
  if (payable.choice === "REFUND") {
    return payable.choiceSource === "SALES"
      ? "Nhân viên kinh doanh đã ghi lựa chọn của Quý khách: hoàn tiền."
      : "Quý khách đã chọn hoàn tiền.";
  }
  return "Chưa chọn, mặc định là hoàn tiền.";
}

/**
 * Body `POST /orders/me/{orderId}/payables/{payableId}/choice` — chỉ một lựa chọn khác lựa chọn hiện tại (chọn lại
 * đúng lựa chọn cũ không đổi gì). Form bắt đầu ở lựa chọn hiện tại hoặc "" khi chưa chọn.
 */
export function payableChoiceInputSchema(current: PayableChoice | null) {
  return z.object({
    choice: z
      .union([z.enum(PAYABLE_CHOICES), z.literal("")])
      .refine((value) => value !== "" && value !== current, {
        message: "Quý khách chọn một cách khác lựa chọn hiện tại.",
      })
      .pipe(z.enum(PAYABLE_CHOICES)),
  });
}

/** Lý do BE từ chối ghi lựa chọn (`CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED`, `details.reason`) — lời khách đọc. */
const REFUSAL_TEXT: Readonly<Record<string, string>> = {
  ALREADY_CREDIT:
    "Số tiền này đã được giữ làm khoản trừ. Muốn đổi lại thành hoàn tiền, Quý khách nhắn cho chúng tôi.",
  CANCELLED: "Số tiền này không còn phải trả cho Quý khách.",
  NOTHING_TO_REFUND:
    "Đơn không còn tiền phải hoàn cho Quý khách: đã hoàn xong hoặc đã giữ làm khoản trừ.",
};

const ERROR_TEXT: Readonly<Record<string, string>> = {
  CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED:
    "Không ghi được lựa chọn cho số tiền này lúc này. Thông tin mới nhất đã được tải lại.",
  CUSTOMER_PAYABLE_NOT_FOUND:
    "Không tìm thấy số tiền này trên đơn. Thông tin mới nhất đã được tải lại.",
  OPTIMISTIC_LOCK:
    "Số tiền này vừa được cập nhật. Thông tin mới nhất đã được tải lại, Quý khách xem lại rồi chọn.",
};

/** Câu khách đọc cho lỗi khi chọn; null = không phải lỗi riêng của việc chọn (nơi gọi dùng câu chung). */
export function payableErrorText(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.code === "CUSTOMER_PAYABLE_CHOICE_NOT_ALLOWED") {
    const reason = error.details?.["reason"];
    const refusal = typeof reason === "string" ? REFUSAL_TEXT[reason] : undefined;
    if (refusal) return refusal;
  }
  return ERROR_TEXT[error.code] ?? null;
}
