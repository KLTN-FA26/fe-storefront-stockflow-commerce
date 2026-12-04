import { CHAT_EINVOICE_STATUS_LABELS as EINVOICE } from "@/constants/chat-thread-panel-text";

import { CONTRACT_STATUS, ORDER_STATUS, QUOTE_STATUS } from "@/lib/domain/status-map";

import { contextKindLabel, designStatusMeta } from "./labels";
import { contextHref } from "./selectors";
import { shownContexts } from "./thread-facts";

import type { OrderDisplayGroupKey, StatusMeta } from "@/lib/domain/status-map";
import type { ChatContext } from "./types";

/**
 * An order's own status (what the conversation detail's context carries, BE ContextResolver) read as the customer's
 * order pages show it (BE CustomerOrdersService#statusGroup). Statuses whose group depends on facts the context does
 * not carry (whether goods were kept, whether a closed order was refunded) show no badge rather than a guess.
 */
const ORDER_GROUP: Readonly<Record<string, OrderDisplayGroupKey>> = {
  DRAFT: "CONTRACT_UPDATING",
  PENDING_CONTRACT: "AWAITING_CONTRACT",
  PENDING_PAYMENT: "AWAITING_PAYMENT",
  ON_HOLD: "UNDER_REVIEW",
  CONFIRMED: "CONFIRMED",
  AWAITING_STOCK: "AWAITING_STOCK",
  IN_PRODUCTION: "IN_PRODUCTION",
  READY_TO_FULFILL: "PREPARING",
  PICKING: "PREPARING",
  PACKED: "PREPARING",
  SHIPPED: "SHIPPING",
  DELIVERY_FAILED: "SHIPPING",
  DELIVERED: "DELIVERED",
  COMPLETED: "COMPLETED",
  RETURN_REQUESTED: "RETURN_REQUESTED",
  CANCELLED: "CANCELLED",
};

const EINVOICE_STATUS: Readonly<Record<string, StatusMeta>> = {
  ISSUED: { label: EINVOICE.ISSUED, tone: "positive" },
  REPLACED: { label: EINVOICE.REPLACED, tone: "muted" },
};

const known = (table: Readonly<Record<string, StatusMeta>>, status: string) =>
  status === "UNKNOWN" ? null : (table[status] ?? null);

/** A context's current status as its own page words it; null when the BE sent none or the FE has no word for it. */
export function contextStatusMeta(
  context: Pick<ChatContext, "kind" | "status">,
): StatusMeta | null {
  const status = context.status;
  if (!status) return null;
  switch (context.kind) {
    case "QUOTE":
      return known(QUOTE_STATUS, status);
    case "CONTRACT":
      return known(CONTRACT_STATUS, status);
    case "ORDER": {
      const group = ORDER_GROUP[status];
      return group ? ORDER_STATUS[group] : null;
    }
    case "EINVOICE":
      return known(EINVOICE_STATUS, status);
    case "DESIGN":
      return status === "DRAFT" ? null : designStatusMeta(status, false);
    default:
      return null;
  }
}

export interface ContextRow {
  id: string;
  kind: string;
  /** Its number or name; the kind again when the BE sent no label. */
  name: string;
  href: string | null;
  status: StatusMeta | null;
}

const attachedTime = (context: ChatContext) =>
  context.attachedAt ? Date.parse(context.attachedAt) || 0 : 0;

/**
 * The panel's rows: the contexts the customer is shown, the most recently attached first (a context without a time
 * last, in the BE's order), each with its link and status.
 */
export function contextRowsOf(
  contexts: readonly ChatContext[],
  contractOrders: Readonly<Record<string, string>>,
): ContextRow[] {
  return shownContexts(contexts)
    .map((context, index) => ({ context, index }))
    .sort((a, b) => attachedTime(b.context) - attachedTime(a.context) || a.index - b.index)
    .map(({ context }) => {
      const kind = contextKindLabel(context.kind);
      return {
        id: context.id,
        kind,
        name: context.label ?? kind,
        href: contextHref(context, contractOrders[context.refId]),
        status: contextStatusMeta(context),
      };
    });
}
