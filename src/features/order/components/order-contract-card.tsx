"use client";

import { RefreshCw } from "lucide-react";

import { FLOW_TEXT } from "@/constants/order-order-contract-card-text";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { cn } from "@/lib/utils";
import { describeApiError } from "@/lib/api/describe-error";
import { formatDate } from "@/lib/format/date";
import { useMyOrderInstallments } from "@/lib/installments";

import { Alert, Skeleton } from "@/components/shared";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";

import { CONTRACT_SECTION_ID, CONTRACT_STATUS_META } from "../contract-labels";
import { useMyDeliverySchedule, useMyOrderContract } from "../contract-queries";

import { ContractEvidence, ContractRevisions } from "./contract-evidence";
import { ContractSigningActions } from "./contract-signing-actions";
import { Files } from "./order-contract-files";
import { ContractDeliverySchedule, ContractPaymentPlan } from "./order-contract-schedule";
import { CARD, Terms } from "./order-contract-terms";

import type { OrderStatus } from "../types";
import type { OpenSupplement } from "./contract-signing-actions";

/**
 * The order's sales contract once Sales sent it (WF-02 D3, kltn-docs 14 §4.3 step 13, 17 §5.2):
 * number, status, the three signing steps while it waits on the customer (SF-UX-24), delivery
 * schedule, payment plan, terms and total, signing date, its files and a conversation with Sales
 * about it. No contract yet: no card. Its id, `hop-dong`, is where chat cards link to.
 */
export function OrderContractCard({
  orderId,
  orderStatus,
  quoteNumber,
  openSupplement = null,
}: {
  orderId: string;
  quoteNumber?: string | null | undefined;
  /** The order's own status: the liquidation paper is offered once the order ended. */
  orderStatus?: OrderStatus;
  /** A supplementary quote of the order still open: no signing until it is settled (§6.4). */
  openSupplement?: OpenSupplement | null;
}) {
  const query = useMyOrderContract(orderId);
  // The windows in force refine the contract's schedule; asked once a contract is there to show
  const schedule = useMyDeliverySchedule(orderId, Boolean(query.data));
  // Each batch shows its own installments (E-SF1). Shared with the payment card (same query key), so
  // no second request; none before a contract (404 INSTALLMENT_NOT_FOUND), which shows nothing here.
  const installments = useMyOrderInstallments(orderId, Boolean(query.data));
  if (query.data === null) return null;
  const contract = query.data;

  return (
    <section
      id={CONTRACT_SECTION_ID}
      className={cn(CARD, "scroll-mt-[var(--sticky-top)] space-y-4")}
      aria-labelledby="order-contract-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            id="order-contract-heading"
            className="font-display text-ink-primary text-base font-semibold"
          >
            {FLOW_TEXT.orderContractCardText1}
          </h2>
          {contract ? (
            <p className="text-ink-secondary font-mono text-sm tabular-nums">
              {contract.contractNumber}
            </p>
          ) : null}
        </div>
        {contract ? <ToneBadge size="sm" {...CONTRACT_STATUS_META[contract.status]} /> : null}
      </div>
      {query.isPending ? (
        <Skeleton
          role="status"
          aria-label={FLOW_TEXT.orderContractCardText2}
          className="h-32 w-full rounded-[var(--r-md)]"
        />
      ) : !contract ? (
        <div className="space-y-2" role="alert">
          <Alert tone="warning" title={FLOW_TEXT.orderContractCardText3}>
            {describeApiError(query.error)}
          </Alert>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden className="mr-2 size-4" />
            {FLOW_TEXT.orderContractCardText4}
          </Button>
        </div>
      ) : (
        <>
          {contract.status === "CHANGES_REQUESTED" && (
            <p role="status" className="text-ink-secondary text-sm">
              {contract.revisingFor
                ? S.revisingFor(contract.revisingFor.supplementNumber)
                : FLOW_TEXT.orderContractCardText5}
            </p>
          )}
          <ContractSigningActions
            quoteNumber={quoteNumber}
            contract={contract}
            openSupplement={openSupplement}
          />
          <ContractEvidence contract={contract} />
          <ContractRevisions contract={contract} />
          {contract.signedOn ? (
            <p className="text-ink-secondary text-sm">
              {FLOW_TEXT.orderContractCardText6}{" "}
              <span className="text-ink-primary font-medium tabular-nums">
                {formatDate(contract.signedOn)}
              </span>
            </p>
          ) : null}
          {contract.status !== "CHANGES_REQUESTED" && (
            <>
              <ContractDeliverySchedule
                batches={contract.deliverySchedule}
                effective={schedule.data}
                installments={installments.data?.installments}
              />
              <ContractPaymentPlan plan={contract.paymentPlan} />
            </>
          )}
          <Terms contract={contract} />
          <Files orderId={orderId} contract={contract} orderStatus={orderStatus} />
        </>
      )}
    </section>
  );
}
