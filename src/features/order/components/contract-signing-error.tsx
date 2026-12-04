import Link from "next/link";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";

import {
  describeSigningError,
  isOtpLocked,
  isMergeAskPending,
  isSupplementInPreparation,
} from "../contract-signing-rules";

/**
 * A refused signing step, in words. When Sales are preparing a supplement of the order (409
 * CONTRACT_SUPPLEMENT_IN_PREPARATION) or the codes are locked (429 CONTRACT_OTP_LOCKED, only Sales
 * extending the deadline lifts it) nothing on the page can help, so the customer is offered the
 * order's conversation with Sales beside the sentence.
 */
export function ContractSigningError({ error, orderId }: { error: unknown; orderId: string }) {
  const waiting = isSupplementInPreparation(error) || isMergeAskPending(error);
  const askSales = waiting || isOtpLocked(error);
  return (
    <div role="alert" className="space-y-1 text-sm">
      <p className={waiting ? "text-warning-ink" : "text-danger-ink"}>
        {describeSigningError(error)}
      </p>
      {askSales ? (
        <Link
          href={STORE_ROUTES.chat.about("ORDER", orderId)}
          className="text-accent inline-flex min-h-11 items-center font-medium"
        >
          {CHAT_WITH_SALES}
        </Link>
      ) : null}
    </div>
  );
}
