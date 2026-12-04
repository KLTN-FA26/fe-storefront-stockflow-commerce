/**
 * Query-key roots that more than one feature invalidates. A feature must not import another's
 * `queryKeys` (feature boundaries), so the shared root lives here and the owner builds on it.
 */
export const ORDERS_QUERY_ROOT = ["orders"] as const;

/** The customer's quotes: the quote page owns `quoteKeys`; a merge ask or an order re-reads them. */
export const QUOTES_QUERY_ROOT = ["quotes"] as const;

/** A project's merge asks as the quote page and the chat card read them (flow audit §4). */
export const MERGE_ASKS_QUERY_ROOT = ["merge-asks"] as const;
