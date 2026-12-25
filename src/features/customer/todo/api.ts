import { z } from "zod";

import { api } from "@/lib/api/client";
import { REPEATED_PARAMS } from "@/lib/api/repeated-params";
import { FIRST_ROWS, waitingPage } from "@/lib/orders/waiting-lists";
import { beId } from "@/lib/validation/primitives";

// What waits for the customer, for the head of the orders page (SF-UX-39): the first of each kind and how many there are
// in all. The rows are parsed loosely here instead of through the order and design features (a feature does not import
// another); the quotes and the returns are read in lib/orders/waiting-lists.ts, as the lists' tabs count them too.

const text = z.string().nullish();
const amount = z.number().nullish();

const orderPage = waitingPage(
  z.object({
    orderId: beId(),
    orderNumber: z.string().min(1),
    firstItemName: text,
    placedAt: text,
    total: amount,
    currency: text,
    contractStatus: text,
    deliveryState: text,
  }),
);
const designPage = waitingPage(z.object({ id: beId(), name: text, reviewedAt: text }));
const contractDto = z.object({
  signBy: text,
  canSign: z.boolean().nullish(),
  mergeAskPending: z.boolean().nullish(),
  supplementInPreparation: z.boolean().nullish(),
  openSupplement: z.unknown().optional(),
});

export type OrderRows = z.infer<typeof orderPage>;
export type ReturnedDesigns = z.infer<typeof designPage>;
export type ContractTerms = z.infer<typeof contractDto>;

const read = async <T>(
  schema: z.ZodType<T>,
  url: string,
  params: Record<string, unknown>,
  signal?: AbortSignal,
) => {
  const { data } = await api.get<unknown>(url, {
    params: { ...params, page: 0, size: FIRST_ROWS },
    ...REPEATED_PARAMS,
    ...(signal ? { signal } : {}),
  });
  return schema.parse(data);
};

/** The contract waits for a signature: the customer's, or the company's once theirs is on it (`contractStatus`). */
export const readContractsToSign = (signal?: AbortSignal) =>
  read(orderPage, "/orders/me", { status: "PENDING_CONTRACT" }, signal);

/** By when a contract is to be signed, and whether something about it is settled first. */
export async function readContractTerms(
  orderId: string,
  signal?: AbortSignal,
): Promise<ContractTerms> {
  const { data } = await api.get<unknown>(
    `/orders/me/${encodeURIComponent(orderId)}/contract`,
    signal ? { signal } : {},
  );
  return contractDto.parse(data);
}

/** The orders with goods on the road, or brought back from it: a delivery nobody took in leaves its order SHIPPED. */
export const readOrdersOnTheRoad = (signal?: AbortSignal) =>
  read(
    orderPage,
    "/orders/me",
    { status: ["SHIPPED", "PARTIALLY_FULFILLED", "DELIVERY_FAILED"] },
    signal,
  );

/** The designs a reviewer sent back, the oldest first (HOP-DONG-API-B §B3). */
export const readReturnedDesigns = (signal?: AbortSignal) =>
  read(designPage, "/designs", { returned: true }, signal);
