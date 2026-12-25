import Link from "next/link";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { Notice } from "@/components/storefront/desk/notice";

import {
  describeSigningError,
  isMergeAskPending,
  isOtpLocked,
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
  return (
    <Notice urgent>
      {describeSigningError(error)}{" "}
      {waiting || isOtpLocked(error) ? (
        <Link
          href={STORE_ROUTES.chat.about("ORDER", orderId)}
          className="font-semibold whitespace-nowrap underline underline-offset-4"
        >
          {CHAT_WITH_SALES}
        </Link>
      ) : null}
    </Notice>
  );
}
