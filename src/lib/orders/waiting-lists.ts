import { queryOptions, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { QUOTES_QUERY_ROOT } from "@/lib/api/query-keys";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { returnKeys } from "@/lib/returns";
import { beId } from "@/lib/validation/primitives";

/*
 * The two lists of papers waiting for the customer that more than one place reads: the cards at the head of the orders
 * and the counts on the tabs of every list beside them (one request each for both).
 */

/** Of each kind: more than wait for one customer at a time, so what is counted is also what can be opened. */
export const FIRST_ROWS = 20;
/** HOP-DONG-API-B §B3: the code the customer's returns are read with. */
export const RETURNS_READ = "sales-rmas:READ";

const text = z.string().nullish();
export const waitingPage = <T extends z.ZodType>(row: T) =>
  z.object({ items: z.array(row), totalElements: z.number().int().nonnegative() });

const quotePage = waitingPage(
  z.object({
    id: beId(),
    quoteNumber: z.string().min(1),
    kind: text,
    firstItemName: text,
    validUntil: text,
    total: z.number().nullish(),
    currency: text,
  }),
);
const returnPage = waitingPage(
  z.object({
    id: beId(),
    rmaNumber: text,
    orderId: text,
    orderNumber: text,
    decidedAt: text,
    returnDeadline: text,
  }),
);
export type QuotesToAnswer = z.infer<typeof quotePage>;
export type ReturnsToSend = z.infer<typeof returnPage>;

/** Sent and still valid: the BE reports a SENT quote past its validity as EXPIRED (kltn-docs 14 §5.1). */
export const quotesToAnswer = queryOptions({
  // Under the root the quotes' own pages invalidate, so an answered quote takes its card and its count away.
  queryKey: [...QUOTES_QUERY_ROOT, "list", "waiting"],
  queryFn: async ({ signal }): Promise<QuotesToAnswer> => {
    const params = { status: "SENT", page: 0, size: FIRST_ROWS };
    const { data } = await api.get<unknown>("/quotes", { params, signal });
    return quotePage.parse(data);
  },
  ...QUERY_TIMES.list,
});

/** Approved returns whose goods the customer still has to send back, the oldest approval first. */
export const returnsToSend = queryOptions({
  queryKey: [...returnKeys.all, "waiting"],
  queryFn: async ({ signal }): Promise<ReturnsToSend> => {
    const params = { status: "AWAITING_RETURN", sort: "decidedAt,asc", page: 0, size: FIRST_ROWS };
    const { data } = await api.get<unknown>("/returns/me", { params, signal });
    return returnPage.parse(data);
  },
  ...QUERY_TIMES.list,
});

/** How many quotes wait for an answer and how many returns for their goods; 0 while nobody knows. */
export function useWaitingCounts(): { quotes: number; returns: number } {
  const known = !useMyPermissions().isPending;
  const mayQuotes = useHasPermission(PERM.quotesRead) && known;
  const mayReturns = useHasPermission(RETURNS_READ) && known;
  const quotes = useQuery({ ...quotesToAnswer, enabled: mayQuotes });
  const returns = useQuery({ ...returnsToSend, enabled: mayReturns });
  return { quotes: quotes.data?.totalElements ?? 0, returns: returns.data?.totalElements ?? 0 };
}
