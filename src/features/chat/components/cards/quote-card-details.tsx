import { FLOW_TEXT } from "@/constants/chat-quote-card-text";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { LineGoods } from "@/components/storefront/line-goods";

import { quoteLineName } from "../../card-payloads";
import { Fact, Facts, cardMoney } from "./card-frame";

import type { QuoteCardPayload } from "../../card-payloads";
import type { QuotePricing } from "../../types";

/**
 * The card's facts and lines. A line reads by its name on the card (BE QuoteCards.Line `name`: the design, else
 * "product (variant)") with the SKU code beneath it (UX round 3 K8); the code alone when the card names nothing better.
 * The quote read from the BE adds only the design's picture.
 */
export function QuoteCardDetails({
  payload,
  revising,
  pricing,
}: {
  payload: QuoteCardPayload;
  revising: boolean;
  /** The quote read from the BE (`GET /quotes/{id}`), when the card reads it: the design's picture. */
  pricing?: QuotePricing | undefined;
}) {
  const previewOf = (lineId: string) =>
    pricing?.lines.find((read) => read.id === lineId)?.previewUrl;
  return (
    <>
      {payload.projectName ? (
        <p className="text-ink-secondary">
          {L.project}: {payload.projectName}
        </p>
      ) : null}
      {revising && payload.revisionNote ? (
        <p className="text-ink-secondary whitespace-pre-wrap">{payload.revisionNote}</p>
      ) : null}
      {payload.kind === "SUPPLEMENT" ? (
        <p className="text-ink-secondary">
          {payload.baseNumber ? S.listOf(payload.baseNumber) : S.supplement}
        </p>
      ) : null}
      <Facts>
        {payload.validUntil ? (
          <Fact label={FLOW_TEXT.quoteCardText5} numeric>
            {formatDateTime(payload.validUntil)}
          </Fact>
        ) : null}
        {payload.requestedDeliveryDate ? (
          <Fact label={FLOW_TEXT.quoteCardText6} numeric>
            {formatDate(payload.requestedDeliveryDate)}
          </Fact>
        ) : null}
      </Facts>
      <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
        {payload.lines.map((line) => (
          <li key={line.id} className="space-y-0.5 p-2.5">
            <LineGoods
              prefix={`${FLOW_TEXT.quoteCardText7}${line.lineNo} · `}
              sku={line.sku}
              designName={quoteLineName(line)}
              previewUrl={previewOf(line.id)}
            />
            <p className="text-ink-secondary tabular-nums">
              {line.cartons ? FLOW_TEXT.quoteCardText8(formatNumber(line.cartons)) : ""}
              {line.units !== null && line.units !== undefined
                ? FLOW_TEXT.quoteCardText9(formatNumber(line.units))
                : ""}
              {line.unitPrice !== null && line.unitPrice !== undefined
                ? FLOW_TEXT.quoteCardText10(cardMoney(line.unitPrice, payload.currency))
                : ""}
            </p>
            {line.acceptedCartons !== null && line.acceptedCartons !== undefined ? (
              <p className="text-positive-ink tabular-nums">
                {FLOW_TEXT.quoteCardText11}
                {formatNumber(line.acceptedCartons)}
                {FLOW_TEXT.quoteCardText12}
              </p>
            ) : null}
            <p className="text-ink-primary text-right font-semibold tabular-nums">
              {line.lineTotal !== null && line.lineTotal !== undefined
                ? cardMoney(line.lineTotal, payload.currency)
                : FLOW_TEXT.quoteCardText13}
            </p>
          </li>
        ))}
      </ul>
      <Facts>
        {payload.proposedTotal !== null && payload.proposedTotal !== undefined ? (
          <Fact label={FLOW_TEXT.quoteCardText14} numeric>
            {cardMoney(payload.proposedTotal, payload.currency)}
          </Fact>
        ) : null}
        {payload.acceptedTotal !== null && payload.acceptedTotal !== undefined ? (
          <Fact label={FLOW_TEXT.quoteCardText15} numeric>
            {cardMoney(payload.acceptedTotal, payload.currency)}
          </Fact>
        ) : null}
      </Facts>
    </>
  );
}
