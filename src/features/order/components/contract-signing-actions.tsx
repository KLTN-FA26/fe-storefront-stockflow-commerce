"use client";

import Link from "next/link";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { Notice } from "@/components/storefront/desk/notice";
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
  const late = actions.overdue ? "sign-deadline-help" : undefined;
  return (
    <div className="space-y-4">
      <ContractWaitingNotice contract={contract} quoteNumber={quoteNumber} />
      {contract.status === "SENT" && blocked && openSupplement ? (
        <Notice title={S.openTitle}>{S.openHint(openSupplement.quoteNumber)}</Notice>
      ) : null}
      {contract.status === "SENT" && (
        <div className="flex flex-wrap items-start gap-3">
          {blocked && openSupplement ? (
            <Button asChild>
              <Link href={STORE_ROUTES.account.quotes.detail(openSupplement.quoteId)}>
                {S.viewSupplement}
              </Link>
            </Button>
          ) : null}
          {actions.sign && !blocked && !unavailable.includes("sign") && (
            <Button
              disabled={actions.overdue}
              aria-describedby={late}
              onClick={() => setDialog("sign")}
            >
              Ký hợp đồng
            </Button>
          )}
          <ContractDownloadButton
            orderId={contract.orderId}
            contractNumber={contract.contractNumber}
            label="Tải hợp đồng"
          />
          {actions.change && !unavailable.includes("change") && (
            <Button variant="outline" onClick={() => setDialog("change")}>
              Yêu cầu sửa
            </Button>
          )}
          {actions.sign && !blocked && !unavailable.includes("upload") && (
            <Button
              variant="link"
              disabled={actions.overdue}
              aria-describedby={late}
              onClick={() => setDialog("upload")}
            >
              Tải lên bản đã ký
            </Button>
          )}
        </div>
      )}
      {contract.status === "SENT" && actions.overdue ? (
        <p id="sign-deadline-help" role="status" className="text-danger-ink text-note">
          Đã quá hạn ký. Quý khách nhắn cho chúng tôi để gia hạn.
        </p>
      ) : null}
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
