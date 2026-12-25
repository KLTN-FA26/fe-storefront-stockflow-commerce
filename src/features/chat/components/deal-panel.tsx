"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";
import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";

import { cn } from "@/lib/cn";
import { formatCompact, formatMoney } from "@/lib/format/money";

import { ToneBadge } from "@/components/storefront/tone-badge";
import { Progress } from "@/components/ui/progress";

import { contextRowsOf, contextStatusMeta } from "../context-status";
import { DEAL_DESIGN_KEY, dealNameOf, dealPanelOf } from "../deal-selectors";
import { ORDER_CONTRACT_ANCHOR } from "../message-selectors";

import { DealDot, useDealTone } from "./deal-tag";
import { ThreadDocuments } from "./thread-documents";

import type { ChatContext, ChatDeal, ChatDeals, ChatReplyTo } from "../types";

export interface DealPanelProps {
  deals: ChatDeals;
  contexts: readonly ChatContext[];
  contractOrders: Readonly<Record<string, string>>;
  /** The thread's filter; a block's header turns it on and off. */
  active: string | null;
  onFilter: (key: string | null) => void;
  /** A quote request's card, by its seq. */
  onJump: (target: ChatReplyTo) => void;
}

const LINK =
  "text-accent hover:underline focus-visible:ring-accent rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <dl className="grid grid-cols-[4rem_minmax(0,1fr)] gap-2 py-0.5">
      <dt className="text-ink-tertiary">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">{children}</dd>
    </dl>
  );
}

function Value({
  href,
  mono = true,
  children,
}: {
  href?: string | null;
  mono?: boolean;
  children: ReactNode;
}) {
  // A document number is what the row is for: it stays whole, a status with no room left goes under it.
  const style = mono ? "shrink-0 font-mono tabular-nums" : "min-w-0 truncate";
  return href ? (
    <Link href={href} className={cn(style, LINK)}>
      {children}
    </Link>
  ) : (
    <span className={cn(style, "text-ink-primary")}>{children}</span>
  );
}

const Aside = ({ children }: { children: ReactNode }) => (
  <span className="text-ink-secondary ml-auto min-w-0 truncate text-right tabular-nums">
    {children}
  </span>
);

const money = (amount: number | null | undefined, currency?: string | null) =>
  amount === null || amount === undefined ? null : formatMoney(amount, currency ?? "VND");

/** The block's frame: its header turns the filter on (or off), its rows list the documents. */
function Block({
  name,
  dealKey,
  active,
  onFilter,
  badge,
  mono,
  title,
  children,
}: {
  name: string;
  title?: string;
  dealKey: string;
  active: string | null;
  onFilter: (key: string | null) => void;
  badge?: ReactNode;
  mono: boolean;
  children: ReactNode;
}) {
  const tone = useDealTone(dealKey);
  const on = active === dealKey;
  return (
    <section
      aria-label={name}
      className={cn(
        "border-border-default bg-bg-surface overflow-hidden rounded-[var(--r-lg)] border",
        on && "border-accent ring-accent/30 ring-1",
      )}
    >
      <button
        type="button"
        aria-pressed={on}
        title={title ?? name}
        onClick={() => onFilter(on ? null : dealKey)}
        className={cn(
          "bg-bg-subtle border-border-default hover:bg-bg-muted focus-visible:ring-accent flex min-h-10 w-full items-center gap-2 px-3 text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
          children ? "border-b" : null,
        )}
      >
        <DealDot tone={tone} />
        <span
          className={cn(
            "text-ink-primary min-w-0 flex-1 truncate text-xs font-semibold",
            mono && "font-mono tabular-nums",
          )}
        >
          {name}
        </span>
        {badge}
      </button>
      {children ? <div className="px-3 py-2 text-xs">{children}</div> : null}
    </section>
  );
}

function DealBlock({ deal, props }: { deal: ChatDeal; props: DealPanelProps }) {
  const status = deal.order?.status
    ? contextStatusMeta({ kind: "ORDER", status: deal.order.status })
    : deal.quote?.status
      ? contextStatusMeta({ kind: "QUOTE", status: deal.quote.status })
      : null;
  const orderHref = deal.order ? STORE_ROUTES.account.orders.detail(deal.order.id) : null;
  const quoteStatus = deal.quote?.status
    ? contextStatusMeta({ kind: "QUOTE", status: deal.quote.status })
    : null;
  const contractStatus = deal.contract?.status
    ? contextStatusMeta({ kind: "CONTRACT", status: deal.contract.status })
    : null;
  const plan = deal.installments;
  const shipping = deal.shipping;
  const delivered =
    shipping?.shipments.filter((shipment) => shipment.status === "DELIVERED").length ?? 0;
  const [invoice, ...moreInvoices] = deal.invoices;
  const requests = deal.requests.filter((request) => request.messageId);
  return (
    <Block
      // The order's number is in its row: the header names the deal by its quote, which every deal has first.
      name={deal.quote?.number ?? dealNameOf(deal)}
      title={dealNameOf(deal)}
      dealKey={deal.key}
      active={props.active}
      onFilter={props.onFilter}
      mono
      badge={status ? <ToneBadge label={status.label} tone={status.tone} size="sm" /> : null}
    >
      {requests.length > 0 ? (
        <Row label={T.rows.request}>
          <span className="flex gap-2">
            {requests.map((request, index) => (
              <button
                key={request.messageId}
                type="button"
                onClick={() => props.onJump({ id: request.messageId ?? "", seq: request.seq })}
                className={LINK}
              >
                {requests.length > 1 ? `${T.rows.open} ${index + 1}` : T.rows.open}
              </button>
            ))}
          </span>
        </Row>
      ) : null}
      {deal.quote ? (
        <Row label={T.rows.quote}>
          <Value href={STORE_ROUTES.account.quotes.detail(deal.quote.id)}>
            {deal.quote.number ?? T.rows.open}
          </Value>
          {quoteStatus ? <Aside>{quoteStatus.label}</Aside> : null}
        </Row>
      ) : null}
      {deal.order ? (
        <Row label={T.rows.order}>
          <Value href={orderHref}>{deal.order.number ?? T.rows.open}</Value>
          {/* Short ("96,8 tr ₫"): the number beside it stays whole; the order page has the exact total. */}
          {deal.order.total !== null && deal.order.total !== undefined ? (
            <Aside>
              {deal.order.currency && deal.order.currency !== "VND"
                ? money(deal.order.total, deal.order.currency)
                : formatCompact(deal.order.total)}
            </Aside>
          ) : null}
        </Row>
      ) : (
        <p className="text-ink-tertiary py-0.5">{T.rows.noOrder}</p>
      )}
      {deal.contract ? (
        <Row label={T.rows.contract}>
          <Value href={orderHref ? `${orderHref}#${ORDER_CONTRACT_ANCHOR}` : null}>
            {deal.contract.number ?? T.rows.open}
          </Value>
          {contractStatus ? <Aside>{contractStatus.label}</Aside> : null}
        </Row>
      ) : null}
      {plan && plan.total > 0 ? (
        <Row label={T.rows.payment}>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex items-baseline justify-between gap-2">
              <Value href={STORE_ROUTES.account.payments} mono={false}>
                {T.installments(plan.paid, plan.total)}
              </Value>
              {plan.outstanding ? (
                <Aside>{T.outstanding(money(plan.outstanding) ?? "")}</Aside>
              ) : null}
            </span>
            <Progress
              value={(plan.paid / plan.total) * 100}
              className="h-1"
              aria-label={T.installments(plan.paid, plan.total)}
            />
          </span>
        </Row>
      ) : null}
      {deal.order && shipping && (shipping.deliveryBatches ?? 0) > 0 ? (
        <Row label={T.rows.shipping}>
          <Value href={orderHref} mono={false}>
            {T.batches(delivered, shipping.deliveryBatches ?? 0)}
          </Value>
        </Row>
      ) : null}
      {invoice ? (
        <Row label={T.rows.invoice}>
          <Value href={STORE_ROUTES.account.invoices}>
            {invoice.invoiceNumber !== null && invoice.invoiceNumber !== undefined
              ? String(invoice.invoiceNumber).padStart(7, "0")
              : (invoice.code ?? T.rows.open)}
          </Value>
          {moreInvoices.length > 0 ? <Aside>+{moreInvoices.length}</Aside> : null}
        </Row>
      ) : null}
    </Block>
  );
}

/**
 * "Nội dung đang trao đổi" grouped by deal (owner decision): one block per deal the customer sees, with its quote,
 * order, contract, installments, shipping and invoices; then "Thiết kế" with the designs the conversation is about;
 * then whatever no deal holds (the project, a product), as the panel listed it before.
 */
export function DealPanel(props: DealPanelProps) {
  const panel = dealPanelOf(props.deals, props.contexts);
  const designRows = contextRowsOf(panel.designs, props.contractOrders);
  const others = contextRowsOf(panel.others, props.contractOrders);
  return (
    <div className="flex flex-col gap-3">
      {panel.deals.map((deal) => (
        <DealBlock key={deal.key} deal={deal} props={props} />
      ))}
      {panel.designCount > 0 || designRows.length > 0 ? (
        <Block
          name={T.design}
          dealKey={DEAL_DESIGN_KEY}
          active={props.active}
          onFilter={props.onFilter}
          mono={false}
        >
          {designRows.length > 0
            ? designRows.map((row) => (
                <div key={row.id} className="flex items-baseline justify-between gap-2 py-0.5">
                  <Value href={row.href} mono={false}>
                    {row.name}
                  </Value>
                  {row.status ? <Aside>{row.status.label}</Aside> : null}
                </div>
              ))
            : null}
        </Block>
      ) : null}
      {others.length > 0 ? (
        <div className="space-y-1">
          <h3 className="text-ink-tertiary px-2 text-xs font-medium">{T.other}</h3>
          <ThreadDocuments rows={others} />
        </div>
      ) : null}
    </div>
  );
}
