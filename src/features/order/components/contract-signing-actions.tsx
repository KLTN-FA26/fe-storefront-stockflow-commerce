"use client";

import Link from "next/link";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/order-contract-signing-actions-text";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { formatDate } from "@/lib/format/date";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { contractSigningActions } from "../contract-signing-rules";

import { ContractWaitingNotice } from "./contract-waiting-notice";
import { ContractDownloadButton } from "./contract-download-button";
import { ContractFallbackDialog } from "./contract-fallback-dialog";
import { ContractSigningDialog } from "./contract-signing-dialog";

import type { Contract } from "../contract-schemas";

/** A supplementary quote of the order still open (flow audit §6.4): signing waits for it. */
export type OpenSupplement = NonNullable<Contract["openSupplement"]>;

export function ContractSigningActions({
  contract,
  quoteNumber,
  openSupplement: orderSupplement = null,
}: {
  contract: Contract;
  quoteNumber?: string | null | undefined;
  openSupplement?: OpenSupplement | null;
}) {
  const permitted = useHasPermission(PERM.ordersUpdate);
  const actions = contractSigningActions(contract, permitted);
  const openSupplement = contract.openSupplement ?? orderSupplement;
  const blocked = openSupplement !== null;
  const [dialog, setDialog] = useState<"sign" | "change" | "upload" | null>(null);
  const [unavailable, setUnavailable] = useState<string[]>([]);
  const hide = () => {
    if (dialog) setUnavailable((previous) => [...previous, dialog]);
    setDialog(null);
  };
  return (
    <div className="space-y-3">
      <ContractWaitingNotice contract={contract} quoteNumber={quoteNumber} />
      {contract.status === "SENT" && (
        <>
          <ContractDownloadButton
            orderId={contract.orderId}
            contractNumber={contract.contractNumber}
            label={FLOW_TEXT.contractSigningActionsText1}
          />
          {contract.signBy && (
            <p className="text-ink-secondary text-sm">
              {FLOW_TEXT.contractSigningActionsText2}
              <span className="tabular-nums">{formatDate(contract.signBy)}</span>
            </p>
          )}
          {actions.overdue && (
            <p id="sign-deadline-help" role="status" className="text-danger-ink text-sm">
              {FLOW_TEXT.contractSigningActionsText3}
            </p>
          )}
          {blocked && openSupplement && (
            <div role="status" className="space-y-2">
              <Alert tone="warning" title={S.openTitle}>
                {S.openHint(openSupplement.quoteNumber)}
              </Alert>
              <Button asChild variant="outline" className="min-h-11 w-full">
                <Link href={STORE_ROUTES.account.quotes.detail(openSupplement.quoteId)}>
                  {S.viewSupplement}
                </Link>
              </Button>
            </div>
          )}
          {actions.sign && !blocked && !unavailable.includes("sign") && (
            <Button
              className="min-h-11 w-full"
              disabled={actions.overdue}
              aria-describedby={actions.overdue ? "sign-deadline-help" : undefined}
              onClick={() => setDialog("sign")}
            >
              {FLOW_TEXT.contractSigningActionsText4}
            </Button>
          )}
          {actions.change && !unavailable.includes("change") && (
            <Button
              variant="outline"
              className="min-h-11 w-full"
              onClick={() => setDialog("change")}
            >
              {FLOW_TEXT.contractSigningActionsText5}
            </Button>
          )}
          {actions.sign && !blocked && !unavailable.includes("upload") && (
            <Button
              variant="link"
              className="min-h-11 w-full"
              disabled={actions.overdue}
              aria-describedby={actions.overdue ? "sign-deadline-help" : undefined}
              onClick={() => setDialog("upload")}
            >
              {FLOW_TEXT.contractSigningActionsText6}
            </Button>
          )}
        </>
      )}
      {dialog === "sign" && (
        <ContractSigningDialog
          contract={contract}
          onClose={() => setDialog(null)}
          onUnavailable={hide}
        />
      )}
      {(dialog === "upload" || dialog === "change") && (
        <ContractFallbackDialog
          mode={dialog}
          contract={contract}
          onClose={() => setDialog(null)}
          onUnavailable={hide}
        />
      )}
    </div>
  );
}
