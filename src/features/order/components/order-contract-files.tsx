"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/order-order-contract-files-text";

import { getMyContractAppendix, getMyContractLiquidation } from "@/lib/documents";

import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { Button } from "@/components/ui/button";

import { ContractDownloadButton } from "./contract-download-button";

import type { Contract } from "../contract-schemas";
import type { OrderStatus } from "../types";

export const ENDED: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
]);

export function ContractPapers({
  orderId,
  contract,
  orderStatus,
}: {
  orderId: string;
  contract: Contract;
  orderStatus: OrderStatus | undefined;
}) {
  if (!contract.signedOn) return null;
  const liquidable =
    contract.status === "COMPLETED" ||
    contract.status === "LIQUIDATED" ||
    (orderStatus !== undefined && ENDED.has(orderStatus));
  return (
    <>
      {contract.appendixAvailable ? (
        <DocumentDownloadButton
          kind="contractAppendix"
          className="w-full"
          label={FLOW_TEXT.orderContractFilesText1}
          ariaLabel={FLOW_TEXT.orderContractFilesText2(contract.contractNumber)}
          load={() => getMyContractAppendix(orderId, contract.contractNumber)}
        />
      ) : null}
      {liquidable ? (
        <DocumentDownloadButton
          kind="contractLiquidation"
          className="w-full"
          label={FLOW_TEXT.orderContractFilesText3}
          ariaLabel={FLOW_TEXT.orderContractFilesText4(contract.contractNumber)}
          load={() => getMyContractLiquidation(orderId, contract.contractNumber)}
        />
      ) : null}
    </>
  );
}

export function Files({
  orderId,
  contract,
  orderStatus,
}: {
  orderId: string;
  contract: Contract;
  orderStatus: OrderStatus | undefined;
}) {
  const signed =
    ["SIGNED", "COMPLETED", "LIQUIDATED"].includes(contract.status) ||
    Boolean(contract.signedOn || contract.signedFileName);
  return (
    <div className="grid gap-2">
      {signed ? (
        <>
          <ContractDownloadButton
            orderId={orderId}
            contractNumber={contract.contractNumber}
            label={FLOW_TEXT.orderContractFilesText5}
          />
          <ContractDownloadButton
            orderId={orderId}
            contractNumber={contract.contractNumber}
            copy="original"
            variant="link"
            label={FLOW_TEXT.signedOriginal}
          />
          <ContractDownloadButton
            orderId={orderId}
            contractNumber={contract.contractNumber}
            copy="sent"
            label={FLOW_TEXT.orderContractFilesText6}
          />
        </>
      ) : ["SENT", "CHANGES_REQUESTED"].includes(contract.status) ? null : (
        <ContractDownloadButton
          orderId={orderId}
          contractNumber={contract.contractNumber}
          label={FLOW_TEXT.orderContractFilesText7}
        />
      )}
      <ContractPapers orderId={orderId} contract={contract} orderStatus={orderStatus} />
      <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
        <Link href={STORE_ROUTES.chat.about("CONTRACT", contract.id)}>
          <MessageCircle aria-hidden className="mr-2 size-4" />
          {FLOW_TEXT.orderContractFilesText8}
        </Link>
      </Button>
    </div>
  );
}
