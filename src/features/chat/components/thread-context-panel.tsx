"use client";

import Link from "next/link";
import { ChevronDown, Undo2 } from "lucide-react";
import { useId, useState } from "react";

import { CHAT_THREAD_PANEL_TEXT as T } from "@/constants/chat-thread-panel-text";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { afterSalesLinksOf } from "../after-sales-links";
import { contextRowsOf } from "../context-status";
import { shownContexts } from "../thread-facts";

import { CARD_LINK } from "./cards/card-frame";
import { DealPanel, type DealPanelProps } from "./deal-panel";
import { GeneralQuoteRequest } from "./general-quote-request";
import { ProjectDossier } from "./project-dossier";
import { ThreadDocuments } from "./thread-documents";

import type { ChatThreadProps } from "../thread-types";
import type { ChatConversation } from "../types";

export interface ThreadContextProps extends Omit<ChatThreadProps, "conversationId"> {
  conversation: ChatConversation;
  /** Contract id → order id, so a contract row opens its order's contract section. */
  contractOrders: Readonly<Record<string, string>>;
}

/**
 * What can be done about the conversation's documents: the link to cancel or return an order it is about (D11.6),
 * then a project's dossier and quote picker, or in the general conversation "Yêu cầu báo giá" with its project
 * chosen first. Null when there is nothing to do.
 */
export function ThreadContextActions({
  conversation,
  renderProjectActions,
  renderGeneralQuote,
}: Omit<ThreadContextProps, "contractOrders">) {
  const orders = conversation.mergedIntoId
    ? []
    : afterSalesLinksOf(shownContexts(conversation.contexts));
  const project = conversation.project;
  const actions = project ? (
    <>
      <ProjectDossier projectId={project.id} />
      {renderProjectActions?.(project.id, conversation.id)}
    </>
  ) : renderGeneralQuote ? (
    <GeneralQuoteRequest renderGeneralQuote={renderGeneralQuote} />
  ) : null;
  if (orders.length === 0 && !actions) return null;
  return (
    <div className="space-y-2">
      {orders.length > 0 ? (
        <div className="flex flex-col items-start">
          {orders.map((order) => (
            <Link key={order.orderId} href={order.href} className={CARD_LINK}>
              <Undo2 aria-hidden className="size-4" />
              {orders.length === 1 || !order.label ? T.afterSalesOne : T.afterSalesOf(order.label)}
            </Link>
          ))}
        </div>
      ) : null}
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

/**
 * The thread's right column from `lg` up: what the conversation is about, one row per document with its current
 * status, then the actions. The general conversation gathers every context over time, so this stands beside the
 * messages, never above them.
 */
export function ThreadSidePanel({
  dealPanel,
  ...props
}: ThreadContextProps & {
  /** Chat by deal: the documents grouped by deal, once the conversation has a deal or a "Thiết kế" message. */
  dealPanel?: Omit<DealPanelProps, "contexts" | "contractOrders"> | null | undefined;
}) {
  return (
    <aside
      aria-label={T.title}
      className="bg-bg-surface border-border-default hidden w-72 shrink-0 flex-col gap-4 overflow-y-auto border-l p-4 lg:flex xl:w-80"
    >
      <h2 className="font-display text-ink-primary text-sm font-semibold">{T.title}</h2>
      {dealPanel ? (
        <DealPanel
          {...dealPanel}
          contexts={shownContexts(props.conversation.contexts)}
          contractOrders={props.contractOrders}
        />
      ) : (
        <ThreadDocuments rows={contextRowsOf(props.conversation.contexts, props.contractOrders)} />
      )}
      <ThreadContextActions {...props} />
    </aside>
  );
}

/**
 * Below `lg`: the documents fold into one row under the header, closed by default, mounted only while open, so a
 * phone never carries a wall of rows above the messages. Nothing when the conversation is about no document.
 */
export function ThreadContextDisclosure({
  conversation,
  contractOrders,
}: Pick<ThreadContextProps, "conversation" | "contractOrders">) {
  const [open, setOpen] = useState(false);
  const regionId = useId();
  const rows = contextRowsOf(conversation.contexts, contractOrders);
  if (rows.length === 0) return null;
  return (
    <div>
      <Button
        type="button"
        variant="ghost"
        aria-expanded={open}
        aria-controls={regionId}
        onClick={() => setOpen((value) => !value)}
        className="text-ink-secondary -mx-2 min-h-11 w-[calc(100%+1rem)] justify-between px-2 text-sm font-medium"
      >
        {T.toggle(rows.length)}
        <ChevronDown
          aria-hidden
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </Button>
      <div id={regionId} className="max-h-[50dvh] overflow-y-auto pb-2">
        {open ? <ThreadDocuments rows={rows} /> : null}
      </div>
    </div>
  );
}
