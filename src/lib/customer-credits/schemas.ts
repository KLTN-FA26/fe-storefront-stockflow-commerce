import { z } from "zod";

import { pageResponseSchema } from "@/lib/api/page-response";
import type { StatusMeta } from "@/lib/domain/status-map";
import { currencySchema } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

/**
 * Khoản trừ của khách (P8 — hợp đồng API P8 §D1; kltn-docs 15 §5.6, BR-36; TT-12, TT-15): số khách chọn giữ lại thay
 * vì nhận hoàn, dùng trừ vào đợt thanh toán của đơn khác (Kế toán lập phiếu thu đối trừ). Không hết hạn; không tự giảm
 * dư nợ hay hạn mức.
 */
export const CUSTOMER_CREDIT_STATUSES = ["OPEN", "USED", "REFUNDED"] as const;

/** BE `CustomerCredit` ở danh sách của khách (`uses` chỉ có ở chi tiết). */
export const customerCreditDtoSchema = z.object({
  creditId: z.string(),
  code: z.string(),
  sourceOrderId: z.string(),
  sourceOrderNumber: z.string().nullish(),
  // Nguồn của số phải trả đã giữ làm khoản trừ: SETTLEMENT | REDUCTION | FAILURE_TERMINATION | FEE_CANCELLED (GT-44).
  sourceKind: z.string().nullish(),
  // Chỉ có ở chi tiết; danh sách gửi null.
  sourceLabel: z.string().nullish(),
  currency: currencySchema,
  amount: z.number(),
  usedAmount: z.number(),
  // Phần khách đổi ý chuyển lại thành hoàn.
  refundedAmount: z.number(),
  remaining: z.number(),
  status: tolerantEnum(CUSTOMER_CREDIT_STATUSES),
  createdAt: z.string(),
});

export const customerCreditPageDtoSchema = pageResponseSchema(customerCreditDtoSchema);

/** BE `CustomerCreditTotals`: tổng còn lại của các khoản trừ `OPEN`. */
export const customerCreditTotalsDtoSchema = z.object({
  currency: currencySchema,
  openCount: z.number().int().nonnegative(),
  remaining: z.number(),
});

export type CustomerCredit = z.infer<typeof customerCreditDtoSchema>;
export type CustomerCreditPage = z.infer<typeof customerCreditPageDtoSchema>;
export type CustomerCreditTotals = z.infer<typeof customerCreditTotalsDtoSchema>;

/** Trạng thái khoản trừ như khách đọc. */
export const CUSTOMER_CREDIT_STATUS_META: Readonly<Record<string, StatusMeta>> = {
  OPEN: { label: "Còn dùng được", tone: "positive" },
  USED: { label: "Đã dùng hết", tone: "muted" },
  REFUNDED: { label: "Đã chuyển thành hoàn tiền", tone: "special" },
};
export const customerCreditStatusMeta = (status: string): StatusMeta =>
  CUSTOMER_CREDIT_STATUS_META[status] ?? { label: "Đang cập nhật", tone: "neutral" };
