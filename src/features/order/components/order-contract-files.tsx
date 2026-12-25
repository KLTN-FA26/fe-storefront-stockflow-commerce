"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";

import { getMyContractAppendix, getMyContractLiquidation } from "@/lib/documents";

import { DocumentDownloadButton } from "@/components/storefront/document-download-button";

import { getSignaturePage } from "../contract-signing-api";

import { ContractDownloadButton } from "./contract-download-button";
import { ContractLinkButton } from "./contract-link-button";

import type { Contract } from "../contract-schemas";
import type { OrderStatus } from "../types";

const ENDED: ReadonlySet<OrderStatus> = new Set<OrderStatus>([
  "COMPLETED",
  "CANCELLED",
  "CLOSED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
]);

/** The papers that come after signing: the appendix of a moved delivery, the liquidation once the order ended. */
function ContractPapers({
  orderId,
  contract,
  orderStatus,
}: {
  orderId: string;
  contract: Contract;
  orderStatus: OrderStatus | undefined;
}) {
  if (!contract.signedOn) return null;
  const { contractNumber } = contract;
  const liquidable =
    contract.status === "COMPLETED" ||
    contract.status === "LIQUIDATED" ||
    (orderStatus !== undefined && ENDED.has(orderStatus));
  return (
    <>
      {contract.appendixAvailable ? (
        <DocumentDownloadButton
          kind="contractAppendix"
          label="Tải phụ lục hợp đồng"
          ariaLabel={`Tải phụ lục hợp đồng ${contractNumber}`}
          load={() => getMyContractAppendix(orderId, contractNumber)}
        />
      ) : null}
      {liquidable ? (
        <DocumentDownloadButton
          kind="contractLiquidation"
          label="Tải biên bản thanh lý"
          ariaLabel={`Tải biên bản thanh lý hợp đồng ${contractNumber}`}
          load={() => getMyContractLiquidation(orderId, contractNumber)}
        />
      ) : null}
    </>
  );
}

/**
 * The contract's files: the one to keep first, then the copies it was made from and the papers that came after it, and
 * the way to ask about it. One still to be signed is downloaded beside signing.
 */
export function ContractFiles({
  orderId,
  contract,
  orderStatus,
}: {
  orderId: string;
  contract: Contract;
  orderStatus: OrderStatus | undefined;
}) {
  const { contractNumber } = contract;
  const signed =
    ["SIGNED", "COMPLETED", "LIQUIDATED"].includes(contract.status) ||
    Boolean(contract.signedOn || contract.signedFileName);
  const file = { orderId, contractNumber };
  return (
    <div className="border-border-default flex flex-wrap items-center gap-x-4 gap-y-3 border-t pt-6">
      {signed ? (
        <ContractDownloadButton {...file} label="Tải bản đã ký" />
      ) : ["SENT", "CHANGES_REQUESTED"].includes(contract.status) ? null : (
        <ContractDownloadButton {...file} label="Tải hợp đồng" />
      )}
      <ContractPapers orderId={orderId} contract={contract} orderStatus={orderStatus} />
      {signed ? (
        <>
          <ContractDownloadButton {...file} copy="sent" variant="link" label="Tải bản gửi ký" />
          <ContractDownloadButton {...file} copy="original" variant="link" label="Bản gốc ký số" />
          {contract.verificationCode ? (
            <ContractLinkButton
              label="Tải trang chứng nhận"
              load={() => getSignaturePage(orderId)}
            />
          ) : null}
        </>
      ) : null}
      <Link
        href={STORE_ROUTES.chat.about("CONTRACT", contract.id)}
        className="text-note flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        Hỏi về hợp đồng này
      </Link>
    </div>
  );
}
