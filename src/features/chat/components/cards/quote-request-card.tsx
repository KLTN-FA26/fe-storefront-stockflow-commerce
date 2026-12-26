"use client";

import { STORE_ROUTES } from "@/constants";

import { desiredDeliveryText } from "@/lib/domain/desired-delivery-dates";
import { mergeAskSummary } from "@/lib/domain/quote-merge-ask";
import { formatNumber } from "@/lib/format/number";

import { Facts } from "@/components/storefront/desk/paper";

import { goodsAmong } from "../../goods";
import { designStatusMeta, mergeRequestStatusMeta, requestStatusMeta } from "../../labels";
import { ProjectGoods } from "../project-goods";
import { useGoods } from "../use-goods";

import { Slip, SlipLink } from "./slip";

import type { Good } from "../../goods";
import type { DesignQuoteRequestPayload, ProjectQuoteRequestPayload } from "../../card-payloads";

/** The customer's own ask for a price; what follows from it is ours to do. */

const cartonsText = (cartons: number | null | undefined) =>
  cartons ? `${formatNumber(cartons)} thùng` : null;

/** The quote drawn up from the request, by number: it comes as a paper of its own once it is sent. */
const quoteFact = (quoteNumber: string | null | undefined) =>
  quoteNumber ? { name: "Báo giá", value: quoteNumber } : null;

/**
 * A card of a single design's request, from before only a project asked a quote (BE PR #560): the
 * BE closed those requests, so the card only tells what was asked, with no promise of a quote.
 */
export function DesignQuoteRequestCard({ payload }: { payload: DesignQuoteRequestPayload }) {
  const asked = { name: payload.designName, sku: payload.customerSku ?? payload.sku };
  // The request carries no picture of the design; the quote drawn up from it does.
  const quoted = useGoods({ quoteId: payload.quoteId });
  const returned = Boolean(payload.returnReason);
  const day = desiredDeliveryText(payload.desiredDeliveryDate, payload.desiredDeliveryDates, "");
  const cartons = cartonsText(payload.cartons);
  return (
    <Slip
      kind="Yêu cầu báo giá"
      state={requestStatusMeta(payload.requestStatus, payload.quoteId)}
      title={payload.designName}
      goods={quoted.goods.length > 0 ? goodsAmong(quoted.goods, [asked]) : quoted.goods}
      actions={
        <SlipLink href={STORE_ROUTES.design.detail(payload.designId)}>Xem bản thiết kế</SlipLink>
      }
    >
      <Facts
        size="md"
        facts={[
          cartons ? { name: "Số lượng", value: cartons } : null,
          day ? { name: "Cần hàng ngày", value: day } : null,
          { name: "Bản thiết kế", value: designStatusMeta(payload.designStatus, returned).label },
          payload.deliveryAddressLabel
            ? { name: "Giao tới", value: payload.deliveryAddressLabel }
            : null,
          quoteFact(payload.quoteNumber),
        ]}
      />
      {returned ? <p>Lý do trả lại: {payload.returnReason}</p> : null}
    </Slip>
  );
}

/** What became of the request, when its state does not say it all. */
function outcomeOf(
  payload: ProjectQuoteRequestPayload,
): { said: string; why?: string | null } | null {
  const merge = mergeAskSummary(payload.merge);
  if (merge) return { said: `${merge.text}.`, why: merge.reason };
  return payload.outcome === "CLOSED_BY_STAFF" ? { said: "Chúng tôi đã đóng yêu cầu." } : null;
}

/**
 * The goods asked for, in the order of the lines beside them, as their project shows them: it holds other designs this
 * request never asked. One no longer among them is told by its own words; goods still being read are waited for.
 */
const goodsAsked = (
  goods: readonly Good[],
  lines: ProjectQuoteRequestPayload["lines"],
): readonly Good[] =>
  goods.length === 0 || lines.length === 0
    ? goods
    : lines.map(
        ({ designId, designName, customerSku }) =>
          goods.find((good) => good.designId === designId) ?? {
            src: null,
            said: [designName, customerSku],
          },
      );

/** It ended without a quote: closed by us, or taken back by the customer (CLOSED). There is no more to follow. */
const ENDED = new Set(["CLOSED_BY_STAFF", "CLOSED"]);

export function ProjectQuoteRequestCard({ payload }: { payload: ProjectQuoteRequestPayload }) {
  const { lines, projectId, projectName, requestId } = payload;
  const day = desiredDeliveryText(payload.desiredDeliveryDate, payload.desiredDeliveryDates, "");
  const outcome = outcomeOf(payload);
  return (
    <ProjectGoods projectId={projectId}>
      {(goods) => (
        <Slip
          kind="Yêu cầu báo giá"
          state={
            mergeRequestStatusMeta(payload.merge?.state) ??
            requestStatusMeta(payload.status, payload.quoteId, payload.outcome)
          }
          title={projectName}
          goods={goods ? goodsAsked(goods, lines) : undefined}
          actions={
            // Followed, and its quote answered, among the orders. Never straight to the quote: the card names it as soon
            // as it is drafted, before the customer may open it. The request's page goes on to it once they may.
            <SlipLink href={STORE_ROUTES.account.quotes.request(projectId, requestId)}>
              {ENDED.has(payload.outcome ?? "") ? "Xem yêu cầu" : "Xem tiến độ"}
            </SlipLink>
          }
        >
          {lines.length > 0 ? (
            <ul className="border-border-default divide-border-default divide-y border-y">
              {lines.map((line) => (
                <li
                  key={line.designId}
                  className="flex items-baseline justify-between gap-6 py-2.5"
                >
                  <span className="text-support min-w-0 font-semibold text-pretty">
                    {line.designName}
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    {cartonsText(line.cartons) ?? designStatusMeta(line.designStatus, false).label}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <Facts
            size="md"
            facts={[
              day ? { name: "Cần hàng ngày", value: day } : null,
              payload.deliveryAddressLabel
                ? { name: "Giao tới", value: payload.deliveryAddressLabel }
                : null,
              outcome ? null : quoteFact(payload.quoteNumber),
            ]}
          />
          {outcome ? (
            <p className="text-pretty">
              {outcome.said}
              {outcome.why ? ` Lý do: ${outcome.why}` : null}
            </p>
          ) : null}
        </Slip>
      )}
    </ProjectGoods>
  );
}
