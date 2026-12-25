import { createContext, useContext } from "react";

import type { ChatDeal } from "../../types";

/** What a paper about an order cannot say itself, and its deal knows. */
interface OrderFacts {
  /** Nothing is left to pay. */
  paidUp: boolean;
  /** The delivery batches nobody took and which have not left again: what is added to one goes with its redelivery. */
  failedBatches: readonly number[];
}

function factsOf({ installments, shipping }: ChatDeal): OrderFacts {
  const trips = shipping?.shipments ?? [];
  return {
    paidUp:
      installments != null && installments.total > 0 && installments.paid >= installments.total,
    failedBatches: trips.flatMap(({ deliveryBatchSeq: seq }) =>
      seq != null &&
      trips.every((trip) => trip.deliveryBatchSeq !== seq || trip.status === "DELIVERY_FAILED")
        ? [seq]
        : [],
    ),
  };
}

const NOTHING_KNOWN: OrderFacts = { paidUp: false, failedBatches: [] };

/** Order id → what is known of it. */
export const orderFactsOf = (deals: readonly ChatDeal[]): Readonly<Record<string, OrderFacts>> =>
  Object.fromEntries(deals.flatMap((deal) => (deal.order ? [[deal.order.id, factsOf(deal)]] : [])));

const FactsContext = createContext<Readonly<Record<string, OrderFacts>>>({});

export const OrderFactsProvider = FactsContext.Provider;

export const useOrderFacts = (orderId: string): OrderFacts =>
  useContext(FactsContext)[orderId] ?? NOTHING_KNOWN;
