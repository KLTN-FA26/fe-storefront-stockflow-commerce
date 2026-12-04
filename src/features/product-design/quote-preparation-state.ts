import { dealTargetId } from "./quote-options-rules";

import type { QuoteDeal, QuoteOptions } from "./quote-options-dto";
import type { WhenAlreadyAsked } from "./quote-options-schemas";
import type { QuoteConflict } from "./quote-options-schemas";
import type { ProjectQuoteRequestInput } from "./types";

export type Values = {
  deliveryAddressId: string;
  /** SEPARATE_DESTINATION, the id of a live quote (a merge ask), or "" until chosen again. */
  destination: string;
  choices: Record<string, { signature: string; choice: WhenAlreadyAsked }>;
};

/** The live deals offered as a destination: none unless the caller sends through quote-request-lines. */
export const dealsOf = (options: QuoteOptions | undefined, allowMerge: boolean): QuoteDeal[] =>
  allowMerge ? (options?.deals ?? []) : [];

export function preparedQuoteInput(
  input: ProjectQuoteRequestInput,
  {
    addressId,
    deal,
    found,
    choices,
  }: {
    addressId: string;
    deal: QuoteDeal | null;
    found: QuoteConflict[];
    choices: Values["choices"];
  },
): ProjectQuoteRequestInput {
  return {
    ...(deal
      ? {
          lines: input.lines,
          ...(input.conversationId ? { conversationId: input.conversationId } : {}),
        }
      : input),
    ...(!deal && addressId ? { deliveryAddressId: addressId } : {}),
    ...(deal
      ? {
          destination: {
            kind: "MERGE" as const,
            quoteId: dealTargetId(deal),
            quoteVersion: deal.quoteVersion,
          },
        }
      : {}),
    lines: input.lines.map((line) => {
      const selected = choices[line.designId];
      return {
        ...line,
        ...(found.some((c) => c.designId === line.designId) && selected
          ? { whenAlreadyAsked: selected.choice }
          : {}),
      };
    }),
  };
}
