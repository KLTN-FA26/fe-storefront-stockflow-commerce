import { z } from "zod";

import { mergeAskStateSchema } from "@/lib/domain/quote-merge-ask";
import { beId } from "@/lib/validation/primitives";

const text = z.string().nullish();
const cardLocationSchema = z
  .object({ conversationId: beId(), messageId: beId(), seq: z.number().int() })
  .nullish();
export const dossierMergeSchema = z.object({
  state: mergeAskStateSchema,
  quoteNumber: text,
  intoQuoteNumber: text,
  declineReason: text,
});
const contractSchema = z.object({
  id: beId(),
  number: z.string(),
  status: z.string(),
  revision: z.number().int(),
  signBy: text,
  sentAt: text,
});
export const projectDossierSchema = z.object({
  project: z.object({ id: beId(), name: z.string(), status: z.string() }),
  requests: z.array(
    z.object({
      id: beId(),
      status: z.string(),
      outcome: text,
      merge: dossierMergeSchema.nullish(),
      deliveryAddressLabel: text,
      lineCount: z.number().int(),
      approvedCount: z.number().int(),
      card: cardLocationSchema,
      // Audit round 2 C4: outcome QUOTED names the quote drawn from it, once the customer was sent it.
      quoteId: beId().nullish(),
      quoteNumber: text,
    }),
  ),
  quotes: z.array(
    z.object({
      quote: z.object({
        id: beId(),
        number: z.string(),
        kind: z.string(),
        baseNumber: text,
        status: z.string(),
        revision: z.number().int(),
        revising: z.boolean(),
        validUntil: text,
        sentAt: text,
        deliveryAddressLabel: text,
        requestKey: text,
        // While `revising`: CUSTOMER_CHANGES or SALES_WITHDRAWN (audit round 2 C10) - the status reads
        // CHANGES_REQUESTED for both, so this tells them apart; `revisionNote` is Sales' reason.
        revisionCause: text,
        revisionNote: text,
      }),
      card: cardLocationSchema,
    }),
  ),
  orders: z.array(
    z.object({
      id: beId(),
      number: z.string(),
      status: z.string(),
      total: z.number(),
      currency: z.string(),
      quoteNumber: text,
      contract: z.object({ contract: contractSchema, card: cardLocationSchema }).nullish(),
      amendments: z.array(z.object({ supplementNumber: z.string(), appliedAt: z.string() })),
    }),
  ),
});
export type ProjectDossierData = z.infer<typeof projectDossierSchema>;
