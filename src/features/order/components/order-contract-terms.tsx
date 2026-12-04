"use client";

import { FLOW_TEXT } from "@/constants/order-order-contract-terms-text";

import { RETURN_WINDOW_DAYS } from "@/lib/domain/return-window";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { ToneBadge } from "@/components/storefront/tone-badge";

import type { Contract } from "../contract-schemas";

export const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";

export function Term({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-ink-primary text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

export function Terms({ contract }: { contract: Contract }) {
  const penalty = contract.penaltyPercent ?? contract.standardTerms?.penaltyPercent;
  const tolerance =
    contract.quantityTolerancePercent ?? contract.standardTerms?.quantityTolerancePercent;
  const warranty = contract.warrantyMonths ?? contract.standardTerms?.warrantyMonths;
  return (
    <dl className="border-border-default space-y-1.5 border-t pt-3 text-sm">
      {contract.freeSampleRounds != null ? (
        <Term label={FLOW_TEXT.orderContractTermsText1}>
          {formatNumber(contract.freeSampleRounds)}
          {FLOW_TEXT.orderContractTermsText2}
        </Term>
      ) : null}
      <Term label={FLOW_TEXT.orderContractTermsText3}>
        {formatNumber(contract.returnWindowDays ?? RETURN_WINDOW_DAYS)}
        {FLOW_TEXT.orderContractTermsText4}
      </Term>
      {contract.status !== "CHANGES_REQUESTED" && (
        <>
          {contract.nonStandardTerms === true && (
            <div>
              <ToneBadge tone="warning" label={FLOW_TEXT.orderContractTermsText5} />
            </div>
          )}
          {penalty != null && (
            <Term label={FLOW_TEXT.orderContractTermsText6}>{formatNumber(penalty)}%</Term>
          )}
          {tolerance != null && (
            <Term label={FLOW_TEXT.orderContractTermsText7}>{formatNumber(tolerance)}%</Term>
          )}
          {warranty != null && (
            <Term label={FLOW_TEXT.orderContractTermsText8}>
              {formatNumber(warranty)}
              {FLOW_TEXT.orderContractTermsText9}
            </Term>
          )}
          {contract.specialTerms && (
            <div className="space-y-1">
              <dt className="text-ink-secondary">{FLOW_TEXT.orderContractTermsText10}</dt>
              <dd className="break-words whitespace-pre-wrap">{contract.specialTerms}</dd>
            </div>
          )}
        </>
      )}
      <div className="flex justify-between gap-4">
        <dt className="text-ink-primary font-semibold">{FLOW_TEXT.orderContractTermsText11}</dt>
        <dd className="text-ink-primary font-bold tabular-nums">
          {formatMoney(contract.totals.totalAmount)}
        </dd>
      </div>
    </dl>
  );
}
