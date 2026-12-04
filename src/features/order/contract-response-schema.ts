import { z } from "zod";

import {
  contractOpenSupplementSchema,
  contractRevisingForSchema,
} from "@/lib/domain/order-amendment";
import { beId, isoDate } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import {
  contractStatusSchema,
  instantSchema,
  amountSchema,
  contractPartyDtoSchema,
  contractBatchDtoSchema,
  contractInstallmentDtoSchema,
} from "./contract-document-schemas";
import { signatureDtoSchema, signerDtoSchema } from "./contract-signing-schemas";

export const contractDtoSchema = z.object({
  id: beId(),
  contractNumber: z.string().min(1),
  orderId: beId(),
  orderNumber: z.string().min(1),
  status: contractStatusSchema,
  seller: contractPartyDtoSchema.nullish(),
  buyer: contractPartyDtoSchema.nullish(),
  freeSampleRounds: z.number().int().nonnegative().nullish(),
  totals: z.object({
    netAmount: amountSchema,
    taxAmount: amountSchema,
    totalAmount: amountSchema,
    currency: z.string().nullish(),
  }),
  deliverySchedule: z
    .array(contractBatchDtoSchema)
    .nullish()
    .transform((batches) => batches ?? []),
  paymentPlan: z
    .array(contractInstallmentDtoSchema)
    .nullish()
    .transform((plan) => plan ?? []),
  sentAt: instantSchema.nullish(),
  signedOn: isoDate.nullish(),
  signedFileName: z.string().nullish(),
  signedAt: instantSchema.nullish(),
  completedAt: instantSchema.nullish(),
  returnWindowDays: z.number().int().nullish(),
  /**
   * WF-05 (BE 81214e74): GET …/contract/appendix answers 200 exactly when this is true - signed, and a
   * delivery window in force differs from the one signed. Absent (an older BE): no appendix offered.
   */
  appendixAvailable: z.boolean().default(false),
  revision: z.number().int().positive().nullish(),
  signBy: isoDate.nullish(),
  overdueToSign: z.boolean().nullish(),
  openSupplement: contractOpenSupplementSchema.nullish(),
  revisingFor: contractRevisingForSchema.nullish(),
  mergeAskPending: z.boolean().nullish(),
  supplementInPreparation: z.boolean().nullish(),
  canSign: z.boolean().nullish(),
  canRequestChanges: z.boolean().nullish(),
  verificationCode: z.string().nullish(),
  customerSignature: signatureDtoSchema.nullish(),
  companySignature: signatureDtoSchema.nullish(),
  sellerSigner: signerDtoSchema.nullish(),
  buyerSigner: signerDtoSchema.nullish(),
  customerSignedAt: instantSchema.nullish(),
  standardTerms: z
    .object({
      penaltyPercent: z.number().int(),
      quantityTolerancePercent: z.number().int(),
      warrantyMonths: z.number().int(),
    })
    .nullish(),
  nonStandardTerms: z.boolean().nullish(),
  termsReview: z.string().nullish(),
  termsReviewDetail: z
    .object({
      note: z.string().nullish(),
      requestedBy: beId().nullish(),
      requestedAt: instantSchema.nullish(),
      decidedBy: beId().nullish(),
      decidedAt: instantSchema.nullish(),
    })
    .nullish(),
  specialTerms: z.string().nullish(),
  penaltyPercent: z.number().nullish(),
  quantityTolerancePercent: z.number().nullish(),
  warrantyMonths: z.number().nullish(),
  version: z.number().int().nonnegative(),
});

/** `{ url, expiresAt }` (BE DownloadLink): the signed file once signed, else the PDF as sent. */
export const contractDocumentDtoSchema = z.object({
  url: z.string().min(1),
  expiresAt: instantSchema.nullish(),
});

export type ContractStatus = z.infer<typeof contractStatusSchema>;

export type ContractBatch = z.infer<typeof contractBatchDtoSchema>;

export type ContractInstallment = z.infer<typeof contractInstallmentDtoSchema>;

/** One order's contract as the customer reads it. */
export type Contract = z.infer<typeof contractDtoSchema>;

export type ContractDocument = z.infer<typeof contractDocumentDtoSchema>;

// ── The delivery schedule in force (kltn-docs 17 §5.2, BR-28): BE DeliveryBatchController
// GET /orders/me/{orderId}/delivery-batches → DeliveryBatchService.Schedule, the customer's view.
// Each batch carries the window the contract was signed with, the window in force, and — when
// Sales moved it — the moves with their reason code and time. The customer's copy names no staff
// member and carries no Sales note or consent evidence (those are internal, 17 §5.2). ──

/** BE WindowChangeReason (17 BR-28). An unknown code is kept so the screen says nothing wrong about it. */
export const WINDOW_CHANGE_REASONS = ["CUSTOMER_REQUEST", "SELLER_DELAY"] as const;

export const windowChangeReasonSchema = tolerantEnum(WINDOW_CHANGE_REASONS);

export const deliveryWindowChangeDtoSchema = z.object({
  id: z.string(),
  oldStart: isoDate.nullish(),
  oldEnd: isoDate.nullish(),
  newStart: isoDate.nullish(),
  newEnd: isoDate.nullish(),
  reason: windowChangeReasonSchema,
  changedAt: instantSchema.nullish(),
});

/**
 * BE BatchState: where a batch stands (17 §5.2). Absent on an older BE (no badge); a state newer than
 * this FE is UNKNOWN, never a failed schedule.
 */
export const DELIVERY_BATCH_STATES = [
  "AWAITING_STOCK",
  "READY",
  "IN_DELIVERY",
  "DELIVERED",
  "CLOSED",
] as const;

export const deliveryBatchStateSchema = tolerantEnum(DELIVERY_BATCH_STATES);
