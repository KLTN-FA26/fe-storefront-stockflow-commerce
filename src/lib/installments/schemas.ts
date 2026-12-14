import { z } from "zod";

import { pageResponseSchema } from "@/lib/api/page-response";
import { beId, currencySchema, isoDate } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

// ── Contract installments (kltn-docs 15 §4.1, §5.1) — BE payment InstallmentController /me. Jackson
// runs with `default-property-inclusion: non_null`, so every nullable field may be absent. ──

/**
 * When an installment falls due (15 §4.1 step 2). CANCELLATION_FEE is a fee the customer pays like an
 * installment (15 §4.6 step 18). FAILED_TRIP_FEE is the redelivery fee
 * (D58): charged, VAT included and due at once, when a redelivery of goods the carrier brought back
 * (for a reason on the customer's side) has its result. ADDRESS_CHANGE_FEE (QUYET-DINH C3): the surcharge for moving
 * the delivery address after signing, a fee item like CANCELLATION_FEE whose amount already includes
 * its VAT (taxed as the shipping fee line and invoiced with the order's other invoices).
 */
export const INSTALLMENT_MILESTONES = [
  "ON_SIGNING",
  "BEFORE_DELIVERY",
  "AFTER_DELIVERY",
  "CANCELLATION_FEE",
  "FAILED_TRIP_FEE",
  "ADDRESS_CHANGE_FEE",
] as const;
export const installmentMilestoneSchema = tolerantEnum(INSTALLMENT_MILESTONES);

/**
 * BE InstallmentStatus (15 §5.1). Overdue is not a status since the WF-05 fix plan §8: it is the
 * `overdue` flag the BE works out from the due day when read.
 */
export const INSTALLMENT_STATUSES = [
  "NOT_DUE",
  "DUE",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED",
] as const;
export const installmentStatusSchema = tolerantEnum(INSTALLMENT_STATUSES);

/** P8 (15 BR-38): đợt gốc / đợt con "phần còn lại" khi một đợt giao có ngoại lệ. */
export const INSTALLMENT_SPLIT_ROLES = ["ORIGINAL", "REMAINDER"] as const;
/** P8 (15 BR-34, TT-6): đợt đến hạn từ ngày Sale quyết giữ hàng chờ khách. */
export const INSTALLMENT_DUE_BASES = ["HOLD_FOR_CUSTOMER"] as const;

const instantSchema = z.iso.datetime({ offset: true });
const amountSchema = z.number().nonnegative();

/** A receipt that paid the installment; on the detail only, and for a customer the live ones only. */
export const installmentReceiptDtoSchema = z.object({
  receiptId: beId(),
  reference: z.string(),
  receivedOn: isoDate,
  amount: amountSchema,
  status: z.string(),
  recordedAt: instantSchema,
});

/** Read-only payment progress; older backends omit these fields. */
export const paymentProgressFields = {
  installmentsPaid: z.number().int().nonnegative().nullish(),
  installmentsTotal: z.number().int().nonnegative().nullish(),
  nextDueDate: isoDate.nullish(),
  nextDueAmount: amountSchema.nullish(),
};

/** BE InstallmentResponse. */
export const installmentDtoSchema = z.object({
  installmentId: beId(),
  contractId: beId(),
  contractNumber: z.string().min(1),
  orderId: beId(),
  orderNumber: z.string().min(1),
  seq: z.number().int().positive(),
  name: z.string(),
  milestone: installmentMilestoneSchema,
  // The delivery batch it is tied to (17 §4.5); absent when none.
  deliveryBatchSeq: z.number().int().positive().nullish(),
  // Use the contractual offset when supplied; never guess it before the milestone is reached.
  dueDays: z.number().int().nonnegative().nullish(),
  // The same batch by id, and when it was delivered in full (HOP-DONG-API-2 BS3); absent when the
  // installment is tied to no batch, the batch is not delivered yet, or on an older BE.
  deliveryBatchId: beId().nullish(),
  deliveryBatchDeliveredAt: instantSchema.nullish(),
  amount: amountSchema,
  paidAmount: amountSchema,
  receivedUnderReview: amountSchema.nullish(),
  // What closing the order's undelivered rest took off it (15 §4.6 step 19).
  reducedAmount: amountSchema.nullish(),
  outstanding: amountSchema,
  currency: currencySchema,
  // When its milestone came; absent while NOT_DUE.
  reachedAt: instantSchema.nullish(),
  // Absent before its milestone and for an installment paid before delivery.
  dueDate: isoDate.nullish(),
  status: installmentStatusSchema,
  overdue: z.boolean(),
  paidAt: instantSchema.nullish(),
  cancelledAt: instantSchema.nullish(),
  // Contract number + installment (15 §4.2 step 5).
  transferReference: z.string().nullish(),
  receipts: z.array(installmentReceiptDtoSchema).nullish(),
  // P8 (hợp đồng API P8 §A; 15 BR-38): giao có ngoại lệ tách đợt thành đợt gốc (ORIGINAL, đến hạn theo thùng đã nhận)
  // và đợt con "phần còn lại" (REMAINDER, chưa có hạn tới khi đợt giao được giao đủ). Vắng: đợt chưa tách / BE cũ.
  splitRole: tolerantEnum(INSTALLMENT_SPLIT_ROLES).nullish(),
  // REMAINDER: đợt gốc của nó và số thứ tự đợt gốc ("Đợt 2 — phần còn lại").
  parentInstallmentId: beId().nullish(),
  parentSeq: z.number().int().positive().nullish(),
  // HOLD_FOR_CUSTOMER: đến hạn vì Sale quyết "giữ hàng chờ khách" sau giao thất bại (15 BR-34, TT-6).
  dueBasis: tolerantEnum(INSTALLMENT_DUE_BASES).nullish(),
});

/** BE OrderInstallmentsResponse (15 §5.2): the payment status is worked out from the installments. */
export const ORDER_PAYMENT_STATUSES = ["UNPAID", "PARTIALLY_PAID", "PAID"] as const;

export const orderInstallmentsDtoSchema = z.object({
  orderId: beId(),
  orderNumber: z.string().min(1),
  contractNumber: z.string().nullish(),
  // Absent when every installment is cancelled.
  paymentStatus: tolerantEnum(ORDER_PAYMENT_STATUSES).nullish(),
  total: amountSchema,
  paid: amountSchema,
  outstanding: amountSchema,
  // Every installment due on signing is paid (15 BR-07).
  onSigningPaid: z.boolean(),
  // What must be paid before goods may leave (15 BR-07, BR-08).
  dueBeforeHandover: amountSchema.nullish(),
  currency: currencySchema,
  installments: z.array(installmentDtoSchema),
});

/** BE InstallmentTransferResponse (15 §4.2 step 5): how to pay one installment by bank transfer. */
export const installmentTransferDtoSchema = z.object({
  installmentId: beId(),
  contractNumber: z.string().min(1),
  orderNumber: z.string().min(1),
  seq: z.number().int().positive(),
  name: z.string(),
  bankName: z.string(),
  accountNumber: z.string(),
  accountName: z.string(),
  amountDue: amountSchema,
  currency: currencySchema,
  // What to write as the transfer content.
  reference: z.string().min(1),
  dueDate: isoDate.nullish(),
  // R5-9, optional: the EMVCo / NAPAS VietQR payload, the same the chat transfer card draws.
  vietQr: z.string().min(1).nullish(),
});

export const installmentPageDtoSchema = pageResponseSchema(installmentDtoSchema);

export type Installment = z.infer<typeof installmentDtoSchema>;
export type InstallmentMilestone = Installment["milestone"];
export type InstallmentStatus = Installment["status"];
export type OrderInstallments = z.infer<typeof orderInstallmentsDtoSchema>;
export type InstallmentTransfer = z.infer<typeof installmentTransferDtoSchema>;
export type InstallmentPage = z.infer<typeof installmentPageDtoSchema>;

// K10: BankEvidence.CustomerTransfer / Match; Jackson omits null fields. The BE returns RECORDED rows only.
const matchedInstallmentDtoSchema = z.object({
  installmentId: beId(),
  installmentSeq: z.number().int(),
  installmentName: z.string().nullish(),
  contractNumber: z.string().nullish(),
  orderId: beId(),
  orderNumber: z.string().nullish(),
  customerId: beId(),
});

export const customerTransferDtoSchema = z.object({
  id: beId(),
  transactionAt: z.iso.datetime({ offset: true }),
  amount: z.number(),
  content: z.string().nullish(),
  bankReference: z.string().nullish(),
  status: tolerantEnum(["RECORDED"]),
  installmentSeq: z.number().int().nullish(),
  installmentName: z.string().nullish(),
  contractNumber: z.string().nullish(),
  orderNumber: z.string().nullish(),
  receiptNumber: z.string().nullish(),
  matchedInstallments: z.array(matchedInstallmentDtoSchema),
});

export const customerTransferPageDtoSchema = pageResponseSchema(customerTransferDtoSchema);
export type CustomerTransfer = z.infer<typeof customerTransferDtoSchema>;
