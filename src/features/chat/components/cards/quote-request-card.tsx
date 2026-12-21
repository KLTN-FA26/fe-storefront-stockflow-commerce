import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";
import { FLOW_TEXT } from "@/constants/chat-quote-request-card-text";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { quoteProgressAnchor } from "@/constants/quote-request-progress-text";

import { desiredDeliveryText } from "@/lib/domain/desired-delivery-dates";
import { formatNumber } from "@/lib/format/number";

import { MergeAskStatus } from "@/components/storefront/merge-ask";
import { ToneBadge } from "@/components/storefront/tone-badge";

import { designStatusMeta, mergeRequestStatusMeta, requestStatusMeta } from "../../labels";

import { CARD_LINK, CardFrame, Fact, Facts } from "./card-frame";

import type { DesignQuoteRequestPayload, ProjectQuoteRequestPayload } from "../../card-payloads";

/** Customer quote requests; Sales performs the document actions. */

/** A drafted quote is not linked until Sales sends it. */
function QuoteDrawnUp({ quoteNumber }: { quoteNumber: string | null | undefined }) {
  return (
    <p className="text-ink-secondary">
      {FLOW_TEXT.quoteRequestCardText1}
      {quoteNumber ? (
        <>
          {" "}
          <span className="text-ink-primary font-mono font-semibold tabular-nums">
            {quoteNumber}
          </span>
        </>
      ) : null}{" "}
      {FLOW_TEXT.quoteRequestCardText2}
    </p>
  );
}

const cartonsText = (cartons: number | null | undefined) =>
  cartons ? FLOW_TEXT.quoteRequestCardText3(formatNumber(cartons)) : "—";

/**
 * A card of a single design's request, from before only a project asked a quote (BE PR #560): the
 * BE closed those requests, so the card only tells what was asked, with no promise of a quote.
 */
export function DesignQuoteRequestCard({ payload }: { payload: DesignQuoteRequestPayload }) {
  const returned = Boolean(payload.returnReason);
  const design = designStatusMeta(payload.designStatus, returned);
  return (
    <CardFrame
      eyebrow={FLOW_TEXT.quoteRequestCardText4}
      title={payload.designName}
      titleMono={false}
      status={requestStatusMeta(payload.requestStatus, payload.quoteId)}
      footer={
        <Link href={STORE_ROUTES.design.detail(payload.designId)} className={CARD_LINK}>
          {FLOW_TEXT.quoteRequestCardText5}
        </Link>
      }
    >
      <Facts>
        {payload.deliveryAddressLabel ? (
          <Fact label={L.address}>{payload.deliveryAddressLabel}</Fact>
        ) : null}
        <Fact label={FLOW_TEXT.quoteRequestCardText6}>
          <ToneBadge label={design.label} tone={design.tone} size="sm" />
        </Fact>
        <Fact label={FLOW_TEXT.quoteRequestCardText7}>
          <span className="font-mono">
            {payload.customerSku ?? FLOW_TEXT.quoteRequestCardText8}
          </span>
        </Fact>
        <Fact label={FLOW_TEXT.quoteRequestCardText9} numeric>
          {cartonsText(payload.cartons)}
        </Fact>
        <Fact label={FLOW_TEXT.quoteRequestCardText10} numeric>
          {desiredDeliveryText(payload.desiredDeliveryDate, payload.desiredDeliveryDates, "—")}
        </Fact>
      </Facts>
      {returned ? (
        <p className="border-danger/30 bg-danger/5 text-ink-primary rounded-[var(--r-md)] border p-2.5">
          <span className="font-semibold">{FLOW_TEXT.quoteRequestCardText11}</span>
          {payload.returnReason}
        </p>
      ) : null}
      {payload.quoteId ? <QuoteDrawnUp quoteNumber={payload.quoteNumber} /> : null}
    </CardFrame>
  );
}

export function ProjectQuoteRequestCard({ payload }: { payload: ProjectQuoteRequestPayload }) {
  const merge = payload.merge;
  const merged = payload.outcome === "MERGED" || merge?.state === "ABSORBED";
  // The project page shows where the request stands until a salesperson closes it without a quote.
  // CLOSED is a quote being drafted (the request closes when Sales draw it up, the card names the
  // quote only once it is sent: then QUOTED); MERGED follows the quote it was merged into.
  const tracked = payload.outcome !== "CLOSED_BY_STAFF";
  return (
    <CardFrame
      eyebrow={FLOW_TEXT.quoteRequestCardText12}
      title={payload.projectName}
      titleMono={false}
      status={
        mergeRequestStatusMeta(merge?.state) ?? requestStatusMeta(payload.status, payload.quoteId)
      }
      footer={
        <Link
          href={
            tracked
              ? `${STORE_ROUTES.design.project(payload.projectId)}#${quoteProgressAnchor(payload.requestId)}`
              : STORE_ROUTES.design.project(payload.projectId)
          }
          className={CARD_LINK}
        >
          {tracked ? FLOW_TEXT.viewProgress : FLOW_TEXT.quoteRequestCardText13}
        </Link>
      }
    >
      <Facts>
        {payload.deliveryAddressLabel ? (
          <Fact label={L.address}>{payload.deliveryAddressLabel}</Fact>
        ) : null}
        <Fact label={FLOW_TEXT.quoteRequestCardText14} numeric>
          {desiredDeliveryText(payload.desiredDeliveryDate, payload.desiredDeliveryDates, "—")}
        </Fact>
      </Facts>
      <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
        {payload.lines.map((line) => {
          const design = designStatusMeta(line.designStatus, false);
          return (
            <li key={line.designId} className="space-y-1 p-2.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-ink-primary font-medium break-words">{line.designName}</span>
                <ToneBadge label={design.label} tone={design.tone} size="sm" className="shrink-0" />
              </div>
              <p className="text-ink-secondary tabular-nums">
                <span className="font-mono">
                  {line.customerSku ?? FLOW_TEXT.quoteRequestCardText15}
                </span>
                {" · "}
                {cartonsText(line.cartons)}
              </p>
            </li>
          );
        })}
      </ul>
      <MergeAskStatus merge={merge} />
      {payload.outcome === "CLOSED_BY_STAFF" ? (
        <p className="text-ink-secondary">{P.closedByStaff}</p>
      ) : payload.outcome === "CLOSED" ? (
        <p className="text-ink-secondary">{P.closed}</p>
      ) : payload.outcome === "MERGED" && !merge ? (
        <p className="text-ink-secondary">{P.merged}</p>
      ) : null}
      {payload.quoteId && !merged ? <QuoteDrawnUp quoteNumber={payload.quoteNumber} /> : null}
    </CardFrame>
  );
}
