"use client";

import { FileDown } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/chat-contract-card-text";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { installmentName } from "@/lib/installments";

import { Button } from "@/components/ui/button";

import { getContractDocumentLink } from "../../api";
import { SIGNED_COPY_SENT, contractStatusMeta, milestoneLabel } from "../../labels";
import { useOpenLink } from "../use-open-link";

import { CARD_LINK, CardFrame, Fact, Facts, cardMoney } from "./card-frame";

import type { ContractCardPayload } from "../../card-payloads";

interface ContractCardProps {
  payload: ContractCardPayload;
  signedCopyAt?: string | null | undefined;
}

export function ContractCard({ payload, signedCopyAt }: ContractCardProps) {
  const download = useOpenLink({ save: true });
  const waiting = payload.status === "SENT";
  const cancelled = payload.status === "CANCELLED";
  const redrawing = payload.status === "CHANGES_REQUESTED" && Boolean(payload.amendedBy);
  const sentCopy = waiting && signedCopyAt ? signedCopyAt : null;
  return (
    <CardFrame
      eyebrow={FLOW_TEXT.contractCardText1}
      title={payload.number}
      status={sentCopy ? SIGNED_COPY_SENT : contractStatusMeta(payload.status)}
      footer={
        cancelled || redrawing ? null : (
          <>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              disabled={download.busy !== null}
              onClick={() =>
                download.open("contract", () =>
                  getContractDocumentLink(payload.documentPath, payload.orderId),
                )
              }
            >
              <FileDown aria-hidden className="size-4" />
              {download.busy ? FLOW_TEXT.contractCardText2 : FLOW_TEXT.contractCardText3}
            </Button>
            <Link
              href={`${STORE_ROUTES.account.orders.detail(payload.orderId)}#hop-dong`}
              className={CARD_LINK}
            >
              {waiting ? FLOW_TEXT.contractCardText4 : FLOW_TEXT.contractCardText5}
            </Link>
          </>
        )
      }
    >
      {payload.amendedBy ? (
        <p role="status" className="text-ink-secondary">
          {payload.status === "CHANGES_REQUESTED"
            ? S.revisingFor(payload.amendedBy)
            : S.amendedByNumber(payload.amendedBy)}
        </p>
      ) : null}
      <Facts>
        {payload.orderNumber ? (
          <Fact label={FLOW_TEXT.contractCardText6} numeric>
            <span className="font-mono">{payload.orderNumber}</span>
          </Fact>
        ) : null}
        {payload.totalAmount !== null && payload.totalAmount !== undefined ? (
          <Fact label={FLOW_TEXT.contractCardText7} numeric>
            {cardMoney(payload.totalAmount, payload.currency)}
          </Fact>
        ) : null}
        {payload.signedOn ? (
          <Fact label={FLOW_TEXT.contractCardText8} numeric>
            {formatDate(payload.signedOn)}
          </Fact>
        ) : null}
        {payload.freeSampleRounds ? (
          <Fact label={FLOW_TEXT.contractCardText9} numeric>
            {formatNumber(payload.freeSampleRounds)}
            {FLOW_TEXT.contractCardText10}
          </Fact>
        ) : null}
      </Facts>
      {payload.paymentPlan.length > 0 ? (
        <div className="space-y-1.5">
          <h4 className="text-ink-primary font-semibold">{FLOW_TEXT.contractCardText11}</h4>
          <ol className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
            {payload.paymentPlan.map((installment) => (
              <li key={installment.seq} className="flex items-start justify-between gap-3 p-2.5">
                <div className="min-w-0">
                  <p className="text-ink-primary font-medium">
                    {FLOW_TEXT.contractCardText12}
                    {installment.seq} · {installmentName(installment.name)}
                  </p>
                  <p className="text-ink-secondary">
                    {milestoneLabel(installment.milestone)}
                    {installment.dueDays ? FLOW_TEXT.contractCardText13(installment.dueDays) : ""}
                  </p>
                </div>
                <p className="text-ink-primary shrink-0 text-right font-semibold tabular-nums">
                  {cardMoney(installment.amount, payload.currency)}
                  {installment.percent ? (
                    <span className="text-ink-tertiary block text-xs font-normal">
                      {formatNumber(installment.percent)}%
                    </span>
                  ) : null}
                </p>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      {sentCopy ? (
        <p role="status" className="text-ink-primary">
          {FLOW_TEXT.contractCardText14}
          <span className="tabular-nums">{formatDateTime(sentCopy)}</span>
          {FLOW_TEXT.contractCardText15}
        </p>
      ) : waiting ? (
        <p className="text-ink-secondary">{FLOW_TEXT.contractCardText16}</p>
      ) : cancelled ? (
        <p className="text-ink-secondary">{FLOW_TEXT.contractCardText17}</p>
      ) : null}
      {download.error ? (
        <p role="alert" className="text-danger">
          {download.error}
        </p>
      ) : null}
      {download.fallback && !cancelled ? (
        <a href={download.fallback} target="_blank" rel="noopener noreferrer" className={CARD_LINK}>
          {FLOW_TEXT.contractCardText18}
        </a>
      ) : null}
    </CardFrame>
  );
}
