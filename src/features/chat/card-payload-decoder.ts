import { z } from "zod";

import {
  contractCardPayloadSchema,
  transferCardPayloadSchema,
  csatCardPayloadSchema,
  orderStatusCardPayloadSchema,
  invoiceCardPayloadSchema,
  sampleCardPayloadSchema,
} from "./document-card-payloads";
import {
  designQuoteRequestPayloadSchema,
  projectQuoteRequestPayloadSchema,
  quoteCardPayloadSchema,
} from "./request-quote-payloads";

import type {
  DesignQuoteRequestPayload,
  ProjectQuoteRequestPayload,
  QuoteCardPayload,
} from "./document-card-payloads";

export type QuoteCardLine = QuoteCardPayload["lines"][number];

/**
 * What a quote card line is called (BE QuoteCards.Line `name`), or null when the card knows nothing better than the
 * SKU: a card stored before lines were named has no `name`, and the BE names a SKU made to no design and of no known
 * product by its own code - shown once, as the SKU, not twice.
 */
export function quoteLineName(line: Pick<QuoteCardLine, "name" | "sku">): string | null {
  const name = line.name?.trim();
  return name && name !== line.sku ? name : null;
}

export type ContractCardPayload = z.infer<typeof contractCardPayloadSchema>;

export type TransferCardPayload = z.infer<typeof transferCardPayloadSchema>;

export type CsatCardPayload = z.infer<typeof csatCardPayloadSchema>;

export type OrderStatusCardPayload = z.infer<typeof orderStatusCardPayloadSchema>;

export type InvoiceCardPayload = z.infer<typeof invoiceCardPayloadSchema>;

export type SampleCardPayload = z.infer<typeof sampleCardPayloadSchema>;

export type ChatCardView =
  | { type: "DESIGN_QUOTE_REQUEST"; payload: DesignQuoteRequestPayload }
  | { type: "PROJECT_QUOTE_REQUEST"; payload: ProjectQuoteRequestPayload }
  | { type: "QUOTE"; payload: QuoteCardPayload }
  | { type: "CONTRACT"; payload: ContractCardPayload }
  | { type: "TRANSFER"; payload: TransferCardPayload; reminder: boolean }
  | { type: "CSAT"; payload: CsatCardPayload }
  | { type: "ORDER_STATUS"; payload: OrderStatusCardPayload }
  | { type: "INVOICE"; payload: InvoiceCardPayload }
  | { type: "SAMPLE_APPROVAL"; payload: SampleCardPayload }
  | { type: "UNKNOWN" };

export const UNKNOWN: ChatCardView = { type: "UNKNOWN" };

/** The typed view of a card's payload; `UNKNOWN` for a kind or payload the FE cannot read. */
export function cardViewOf(kind: string, payload: unknown): ChatCardView {
  if (payload === null || payload === undefined) return UNKNOWN;
  switch (kind) {
    case "QUOTE_REQUEST": {
      const design = designQuoteRequestPayloadSchema.safeParse(payload);
      if (design.success) return { type: "DESIGN_QUOTE_REQUEST", payload: design.data };
      const project = projectQuoteRequestPayloadSchema.safeParse(payload);
      return project.success ? { type: "PROJECT_QUOTE_REQUEST", payload: project.data } : UNKNOWN;
    }
    case "QUOTE": {
      const parsed = quoteCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: "QUOTE", payload: parsed.data } : UNKNOWN;
    }
    case "CONTRACT": {
      const parsed = contractCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: "CONTRACT", payload: parsed.data } : UNKNOWN;
    }
    case "PAYMENT_INFO":
    case "PAYMENT_REMINDER": {
      const parsed = transferCardPayloadSchema.safeParse(payload);
      return parsed.success
        ? {
            type: "TRANSFER",
            payload: parsed.data,
            reminder: kind === "PAYMENT_REMINDER" || parsed.data.reminder === true,
          }
        : UNKNOWN;
    }
    case "CSAT_SURVEY": {
      const parsed = csatCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: "CSAT", payload: parsed.data } : UNKNOWN;
    }
    case "ORDER_STATUS": {
      const parsed = orderStatusCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: "ORDER_STATUS", payload: parsed.data } : UNKNOWN;
    }
    case "INVOICE": {
      const parsed = invoiceCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: "INVOICE", payload: parsed.data } : UNKNOWN;
    }
    case "SAMPLE_APPROVAL": {
      const parsed = sampleCardPayloadSchema.safeParse(payload);
      return parsed.success ? { type: "SAMPLE_APPROVAL", payload: parsed.data } : UNKNOWN;
    }
    default:
      return UNKNOWN;
  }
}
