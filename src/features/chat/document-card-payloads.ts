import { z } from "zod";

import {
  id,
  text,
  count,
  money,
  designQuoteRequestPayloadSchema,
  projectQuoteRequestPayloadSchema,
  quoteCardPayloadSchema,
} from "./request-quote-payloads";
import { sampleCardMediaSchema, sampleCardSkusSchema } from "./sample-card-skus";

/** B.7.4 CONTRACT (`ContractCards.Card` + contractId + documentPath). */
export const contractCardPayloadSchema = z.object({
  amendedBy: text,
  contractId: id,
  number: z.string(),
  orderId: id,
  orderNumber: text,
  status: z.string(),
  totalAmount: money,
  currency: text,
  freeSampleRounds: count,
  paymentPlan: z
    .array(
      z.object({
        seq: z.number().int(),
        name: z.string(),
        milestone: z.string(),
        amount: z.number(),
        percent: money,
        dueDays: count,
        deliveryBatchSeq: count,
      }),
    )
    .nullish()
    .transform((plan) => plan ?? []),
  sentAt: text,
  signedOn: text,
  cancelledAt: text,
  version: count,
  documentPath: text,
});

/**
 * B.7.5 PAYMENT_INFO / PAYMENT_REMINDER (`transferPayload`). `amount` is what is still owed. The card
 * goes to the contract's project conversation and names that project (`projectId`, `projectName`,
 * BE ChatCards.withProject, design §7.6); both absent for a contract of no project.
 */
export const transferCardPayloadSchema = z.object({
  installmentId: id,
  projectId: text,
  projectName: text,
  contractNumber: text,
  orderId: text,
  orderNumber: text,
  seq: count,
  name: text,
  amount: z.number(),
  installmentAmount: money,
  currency: text,
  dueDate: text,
  overdue: z.boolean().nullish(),
  status: text,
  transferContent: z.string(),
  reminder: z.boolean().nullish(),
  bank: z
    .object({
      bankName: z.string(),
      bankBin: text,
      accountNumber: z.string(),
      accountName: z.string(),
    })
    .nullish(),
  vietQr: text,
});

/** B.7.6 CSAT_SURVEY: `{conversationId, scale: 5, score?}`. */
export const csatCardPayloadSchema = z.object({
  scale: count,
  score: count,
});

/** B.7.7 ORDER_STATUS (`shipmentChanged`): a shipment was handed over, delivered or failed. */
export const orderStatusCardPayloadSchema = z.object({
  orderId: id,
  orderNumber: text,
  shipmentId: text,
  shipmentCode: text,
  status: z.string(),
  failureReasonCode: text,
  carrierName: text,
  packageCount: count,
  occurredAt: text,
});

/** B.7.8 INVOICE (`einvoiceIssued`): the issued e-invoice; `files` holds a path per kind or null. */
export const invoiceCardPayloadSchema = z.object({
  id,
  code: text,
  status: text,
  orderId: text,
  orderNumber: text,
  templateCode: text,
  symbol: text,
  invoiceNumber: count,
  issueDate: text,
  currency: text,
  subtotal: money,
  taxTotal: money,
  grandTotal: money,
  hasXml: z.boolean().nullish(),
  hasPdf: z.boolean().nullish(),
});

/** B.7.9 SAMPLE_APPROVAL (`samplePayload`): one print-sample round; WAITING offers the answers. */
export const sampleCardPayloadSchema = z.object({
  roundId: id,
  roundNo: count,
  /** Staff-only: the production order's code. Kept for parsing, never shown (SF-UX-25). */
  productionOrderCode: text,
  /** What the sample is of, when the BE names it; else the card is titled by `skus`. */
  designName: text,
  productName: text,
  salesOrderId: text,
  status: z.string(),
  physicalSampleSentOn: text,
  openedAt: text,
  answeredAt: text,
  /** D137: each SKU with its photos and answer; a card posted before names plain codes (`sample-card-skus`). */
  skus: sampleCardSkusSchema,
  media: sampleCardMediaSchema,
});

export type DesignQuoteRequestPayload = z.infer<typeof designQuoteRequestPayloadSchema>;

export type ProjectQuoteRequestPayload = z.infer<typeof projectQuoteRequestPayloadSchema>;

export type QuoteCardPayload = z.infer<typeof quoteCardPayloadSchema>;
