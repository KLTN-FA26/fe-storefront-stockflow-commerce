"use client";

import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { describeApiError } from "@/lib/api/describe-error";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { useMyOrderInstallments } from "@/lib/installments";

import { Skeleton } from "@/components/shared";
import { Notice } from "@/components/storefront/desk/notice";
import { Facts, PaperHead } from "@/components/storefront/desk/paper";
import { ToneBadge } from "@/components/storefront/tone-badge";

import { CONTRACT_SECTION_ID, contractStateMeta } from "../contract-labels";
import { useMyDeliverySchedule, useMyOrderContract } from "../contract-queries";
import { contractSigningActions } from "../contract-signing-rules";

import { ContractEvidence, ContractRevisions } from "./contract-evidence";
import { ContractSigningActions } from "./contract-signing-actions";
import { ContractFiles } from "./order-contract-files";
import { ContractDeliverySchedule, ContractPaymentPlan } from "./order-contract-schedule";
import { ContractTerms } from "./order-contract-terms";

import type { Contract } from "../contract-schemas";
import type { OrderStatus } from "../types";
import type { OpenSupplement } from "./contract-signing-actions";

/** What one looks for first on a contract: by when to sign it or since when it stands, between whom, over how much. */
function ContractFigures({ contract }: { contract: Contract }) {
  const { overdue } = contractSigningActions(contract, false);
  const batches = contract.deliverySchedule.length;
  return (
    <Facts
      label="Hợp đồng"
      facts={[
        contract.signedOn ? { name: "Ngày ký", value: formatDate(contract.signedOn) } : null,
        contract.status === "SENT" && contract.signBy
          ? {
              name: "Hạn ký",
              value: formatDate(contract.signBy),
              alert: overdue,
              note: overdue ? "Đã quá hạn ký" : undefined,
            }
          : null,
        { name: "Giá trị hợp đồng", value: formatMoney(contract.totals.totalAmount) },
        batches > 0 ? { name: "Giao hàng", value: `${formatNumber(batches)} đợt` } : null,
        contract.paymentPlan.length > 0
          ? { name: "Thanh toán", value: `${formatNumber(contract.paymentPlan.length)} đợt` }
          : null,
      ]}
    />
  );
}

/**
 * The order's sales contract once it was sent (WF-02 D3, kltn-docs 14 §4.3 step 13, 17 §5.2): its number and state, what
 * it comes to, signing it while it waits for the customer (SF-UX-24), what is delivered and paid when, its terms, the
 * signatures and its files. No contract yet: when there will be one. Its id, `hop-dong`, is an address of its own that
 * older links use.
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
  const contract = query.data;

  return (
    <section
      id={CONTRACT_SECTION_ID}
      className="@container scroll-mt-[var(--sticky-top)] space-y-8"
      aria-labelledby="order-contract-heading"
    >
      <PaperHead
        id="order-contract-heading"
        title="Hợp đồng mua bán"
        number={contract?.contractNumber}
        state={contract ? <ToneBadge {...contractStateMeta(contract)} /> : null}
      />
      {contract === null ? (
        <p className="text-support max-w-[44em] text-pretty">
          {orderStatus === "CANCELLED"
            ? "Đơn đã hủy trước khi có hợp đồng."
            : "Chưa có hợp đồng. Khi chúng tôi gửi, Quý khách xem và ký tại đây."}
        </p>
      ) : query.isPending ? (
        <Skeleton
          role="status"
          aria-label="Đang tải"
          className="h-64 w-full rounded-[var(--r-sm)]"
        />
      ) : !contract ? (
        <Notice
          urgent
          title="Chưa tải được hợp đồng"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        >
          {describeApiError(query.error)}
        </Notice>
      ) : (
        <>
          <ContractFigures contract={contract} />
          {contract.status === "CHANGES_REQUESTED" ? (
            <p role="status" className="text-support max-w-[44em] text-pretty">
              {contract.revisingFor
                ? `${S.revisingFor(contract.revisingFor.supplementNumber)}.`
                : "Đã gửi yêu cầu sửa."}
            </p>
          ) : null}
          <ContractSigningActions
            quoteNumber={quoteNumber}
            contract={contract}
            openSupplement={openSupplement}
          />
          {contract.status !== "CHANGES_REQUESTED" ? (
            <div className="grid gap-x-14 gap-y-8 @4xl:grid-cols-2">
              <ContractDeliverySchedule
                batches={contract.deliverySchedule}
                effective={schedule.data}
                installments={installments.data?.installments}
              />
              <ContractPaymentPlan
                plan={contract.paymentPlan}
                installments={installments.data?.installments}
              />
            </div>
          ) : null}
          <ContractTerms contract={contract} />
          <ContractEvidence contract={contract} />
          <ContractFiles orderId={orderId} contract={contract} orderStatus={orderStatus} />
          <ContractRevisions contract={contract} />
        </>
      )}
    </section>
  );
}
