import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { isDueNow, useMyInstallments } from "@/lib/installments";
import { orderFaceOptions } from "@/lib/orders/face";
import { RETURNS_READ, quotesToAnswer, returnsToSend } from "@/lib/orders/waiting-lists";
import { useAwaitingPrintSamples } from "@/lib/print-samples";

import {
  readContractTerms,
  readContractsToSign,
  readOrdersOnTheRoad,
  readReturnedDesigns,
} from "./api";
import {
  contractsWaiting,
  deliveriesWaiting,
  designsWaiting,
  inOrder,
  paymentsWaiting,
  quotesWaiting,
  returnsWaiting,
  samplesWaiting,
  type Waiting,
} from "./waiting";

/** BE GET /installments/me (scope OWN); the same code the installment list checks. */
const INSTALLMENTS_READ = "payment-installments:READ";
/** HOP-DONG-API-B §B3: the codes these two lists are read with. */
const DESIGNS_READ = "design-designs:READ";
const SAMPLES_READ = "production-samples:READ";

/** Enough rows for one customer's open installments of one status. */
const INSTALLMENT_ROWS = 50;

/** Under the roots each feature invalidates, so a signed contract or a resubmitted design takes its card off the page. */
export const waitingKeys = {
  contracts: [...ORDERS_QUERY_ROOT, "list", "waiting"] as const,
  terms: (orderId: string) => [...ORDERS_QUERY_ROOT, "contract-terms", orderId] as const,
  onTheRoad: [...ORDERS_QUERY_ROOT, "list", "on-the-road"] as const,
  designs: ["designs", "list", "waiting"] as const,
};

/** What a part of the page needs of one of the lists it is made of. */
interface Source {
  on: boolean;
  data: Waiting | undefined;
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

const sourceOf = <T>(
  on: boolean,
  { data, isPending, isError, isFetching, refetch }: UseQueryResult<T>,
  toWaiting: (rows: T) => Waiting,
): Source => ({ on, data: data && toWaiting(data), isPending, isError, isFetching, refetch });

const useRows = <T>(
  on: boolean,
  queryKey: readonly unknown[],
  read: (signal?: AbortSignal) => Promise<T>,
) =>
  useQuery({
    queryKey,
    queryFn: ({ signal }) => read(signal),
    enabled: on,
    ...QUERY_TIMES.list,
  });

/** A contract to sign, with the day to sign it by: the list of orders does not say it, the contract does. */
function useContracts(on: boolean): Source {
  const rows = useRows(on, waitingKeys.contracts, readContractsToSign);
  const ids = (rows.data?.items ?? [])
    .filter(({ contractStatus }) => contractStatus !== "CUSTOMER_SIGNED")
    .map(({ orderId }) => orderId);
  const terms = useQueries({
    queries: ids.map((orderId) => ({
      queryKey: waitingKeys.terms(orderId),
      queryFn: ({ signal }: { signal: AbortSignal }) => readContractTerms(orderId, signal),
      ...QUERY_TIMES.detail,
    })),
  });
  return {
    // A contract that cannot be read still waits: its card then says since when.
    ...sourceOf(on, rows, (data) =>
      contractsWaiting(data, (orderId) => terms[ids.indexOf(orderId)]?.data),
    ),
    isPending: rows.isPending || terms.some(({ isPending }) => isPending),
  };
}

/** Deliveries to answer about: told by the orders themselves, which the page reads for their pictures as well. */
function useDeliveries(on: boolean): Source {
  const rows = useRows(on, waitingKeys.onTheRoad, readOrdersOnTheRoad);
  const ids = (rows.data?.items ?? []).map(({ orderId }) => orderId);
  const faces = useQueries({ queries: ids.map((orderId) => orderFaceOptions(orderId)) });
  const unread = faces.filter(({ isError }) => isError);
  return {
    ...sourceOf(on, rows, (data) =>
      deliveriesWaiting(data, (orderId) => faces[ids.indexOf(orderId)]?.data?.delivery),
    ),
    isPending: rows.isPending || faces.some(({ isPending }) => isPending),
    isError: rows.isError || unread.length > 0,
    refetch: () => (rows.isError ? rows.refetch() : unread.forEach((face) => void face.refetch())),
  };
}

/** The installments to pay now, by the same rule as the payments page (`isDueNow`). */
function usePayments(on: boolean): Source {
  const due = useMyInstallments({ status: "DUE", page: 0, size: INSTALLMENT_ROWS }, on);
  const partly = useMyInstallments(
    { status: "PARTIALLY_PAID", page: 0, size: INSTALLMENT_ROWS },
    on,
  );
  return {
    on,
    data:
      due.data && partly.data
        ? paymentsWaiting([...due.data.items, ...partly.data.items].filter((row) => isDueNow(row)))
        : undefined,
    isPending: due.isPending || partly.isPending,
    isError: due.isError || partly.isError,
    isFetching: due.isFetching || partly.isFetching,
    refetch: () => Promise.all([due.refetch(), partly.refetch()]),
  };
}

function useSamples(on: boolean): Source {
  const { data, isPending, isError, isFetching, refetch } = useAwaitingPrintSamples(on);
  return { on, data: data && samplesWaiting(data), isPending, isError, isFetching, refetch };
}

/**
 * What waits for the customer now, of every kind: deliveries to answer about, contracts to sign, installments due, quotes
 * to answer, samples to approve, designs sent back, goods to send back. Each list is read only with its permission (the BE re-checks), and
 * nothing is said until the permissions are known.
 */
export function useWaiting() {
  const signedIn = useSignedIn() === true;
  const permissions = useMyPermissions();
  const known = signedIn && !permissions.isPending;
  const may = {
    quotes: useHasPermission(PERM.quotesRead) && known,
    orders: useHasPermission(PERM.ordersRead) && known,
    payments: useHasPermission(INSTALLMENTS_READ) && known,
    designs: useHasPermission(DESIGNS_READ) && known,
    samples: useHasPermission(SAMPLES_READ) && known,
    returns: useHasPermission(RETURNS_READ) && known,
  };
  const quotes = useQuery({ ...quotesToAnswer, enabled: may.quotes });
  const returns = useQuery({ ...returnsToSend, enabled: may.returns });
  const designs = useRows(may.designs, waitingKeys.designs, readReturnedDesigns);
  const sources = [
    useDeliveries(may.orders),
    useContracts(may.orders),
    usePayments(may.payments),
    sourceOf(may.quotes, quotes, quotesWaiting),
    useSamples(may.samples),
    sourceOf(may.returns, returns, returnsWaiting),
    sourceOf(may.designs, designs, designsWaiting),
  ].filter((source) => source.on);
  const failed = sources.filter((source) => source.isError);
  return {
    known,
    allowed: sources.length > 0,
    isPending: sources.some((source) => source.isPending && !source.isError),
    waiting: inOrder(sources.flatMap((source) => source.data ?? [])),
    failed: failed.length > 0,
    retrying: failed.some((source) => source.isFetching),
    retry: () => failed.forEach((source) => void source.refetch()),
  };
}
