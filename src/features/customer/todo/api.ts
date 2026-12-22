import { z } from "zod";

import { api } from "@/lib/api/client";
import { beId } from "@/lib/validation/primitives";

// What the account home's "Việc cần làm" counts (SF-UX-39): the customer's quotes waiting for an
// answer and the orders whose contract waits to be signed. Only the count and the first few ids are
// read (a link opens the one document when there is only one), so the rows are parsed loosely here
// instead of through the quote and order features (a feature does not import another).

const firstRows = 5;

const todoPage = <T extends z.ZodType>(row: T) =>
  z.object({ items: z.array(row), totalElements: z.number().int().nonnegative() });

const quoteRow = z.object({ id: beId(), quoteNumber: z.string().min(1) });
const orderRow = z.object({ orderId: beId(), orderNumber: z.string().min(1) });

export type TodoDocument = { id: string; number: string };
export type TodoCount = { total: number; first: TodoDocument[] };
/** A kind of work counted with how long its oldest item has waited (HOP-DONG-API-B §B3). */
export type TodoWait = { total: number; oldestAt: string | null; onlyId: string | null };

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

/**
 * GET /quotes?status=SENT: sent and still valid, so waiting for the customer (the BE reports a
 * SENT quote past its validity as EXPIRED, kltn-docs 14 §5.1).
 */
export async function countQuotesToAnswer(signal?: AbortSignal): Promise<TodoCount> {
  const { data } = await api.get<unknown>("/quotes", {
    params: { status: "SENT", page: 0, size: firstRows },
    ...withSignal(signal),
  });
  const page = todoPage(quoteRow).parse(data);
  return {
    total: page.totalElements,
    first: page.items.map((row) => ({ id: row.id, number: row.quoteNumber })),
  };
}

/** GET /orders/me?status=PENDING_CONTRACT: the contract was sent and waits for the signed copy. */
export async function countContractsToSign(signal?: AbortSignal): Promise<TodoCount> {
  const { data } = await api.get<unknown>("/orders/me", {
    params: { status: "PENDING_CONTRACT", page: 0, size: firstRows },
    ...withSignal(signal),
  });
  const page = todoPage(orderRow).parse(data);
  return {
    total: page.totalElements,
    first: page.items.map((row) => ({ id: row.orderId, number: row.orderNumber })),
  };
}

const designRow = z.object({ id: beId(), reviewedAt: z.string().nullish() });
const returnRow = z.object({ id: beId(), decidedAt: z.string().nullish() });

/**
 * GET /designs?returned=true&size=1 (design-designs:READ): the DRAFTs a reviewer sent back, oldest return first, so the
 * first row is the one that has waited longest.
 */
export async function countReturnedDesigns(signal?: AbortSignal): Promise<TodoWait> {
  const { data } = await api.get<unknown>("/designs", {
    params: { returned: true, page: 0, size: 1 },
    ...withSignal(signal),
  });
  const page = todoPage(designRow).parse(data);
  const first = page.items[0];
  return {
    total: page.totalElements,
    oldestAt: first?.reviewedAt ?? null,
    onlyId: page.totalElements === 1 && first ? first.id : null,
  };
}

/**
 * GET /returns/me?status=AWAITING_RETURN&sort=decidedAt,asc&size=1 (sales-rmas:READ): approved returns whose goods the
 * customer still has to send back, the oldest approval first.
 */
export async function countReturnsToSend(signal?: AbortSignal): Promise<TodoWait> {
  const { data } = await api.get<unknown>("/returns/me", {
    params: { status: "AWAITING_RETURN", sort: "decidedAt,asc", page: 0, size: 1 },
    ...withSignal(signal),
  });
  const page = todoPage(returnRow).parse(data);
  const first = page.items[0];
  return {
    total: page.totalElements,
    oldestAt: first?.decidedAt ?? null,
    onlyId: page.totalElements === 1 && first ? first.id : null,
  };
}
