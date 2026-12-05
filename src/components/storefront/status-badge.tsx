import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import {
  CONTRACT_STATUS,
  CUSTOMER_TRANSFER_STATUS,
  ORDER_STATUS,
  QUOTE_STATUS,
  QUOTE_REQUEST_STATUS,
  statusMetaOf,
} from "@/lib/domain/status-map";

import { ToneBadge } from "./tone-badge";

const TABLES = {
  customerTransfer: CUSTOMER_TRANSFER_STATUS,
  quote: QUOTE_STATUS,
  contract: CONTRACT_STATUS,
  order: ORDER_STATUS,
  conversation: {},
  request: QUOTE_REQUEST_STATUS,
};

export function StatusBadge({
  domain,
  status,
  size = "sm",
}: {
  domain: keyof typeof TABLES;
  status: string;
  size?: "sm" | "md";
}) {
  return (
    <span title={status}>
      <ToneBadge {...statusMetaOf(TABLES[domain], status, P.status)} size={size} />
    </span>
  );
}
