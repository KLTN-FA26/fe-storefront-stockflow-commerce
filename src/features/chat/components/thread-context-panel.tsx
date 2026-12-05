"use client";

import Link from "next/link";
import { ChevronDown, PanelRightClose, PanelRightOpen, Undo2 } from "lucide-react";
import { useId, useState } from "react";
import { useLocalStorage } from "usehooks-ts";

import { STORAGE_KEYS } from "@/constants/storage-keys";

import { CHAT_THREAD_PANEL_TEXT as T } from "@/constants/chat-thread-panel-text";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

/** The panel's fold toggle: an icon button whose 1-2 word name is also its tooltip. */
function PanelToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? T.expand : T.collapse;
  const Icon = collapsed ? PanelRightOpen : PanelRightClose;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-expanded={!collapsed}
          onClick={onToggle}
          className="text-ink-secondary hover:text-ink-primary size-8 shrink-0"
        >
          <Icon aria-hidden className="size-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The thread's right column from `lg` up: what the conversation is about, one row per document with its current
 * status, then the actions. The general conversation gathers every context over time, so this stands beside the
 * messages, never above them. It folds to a thin rail so the messages take the width (owner, 2026-12-05); the choice
 * is kept in localStorage, open by default. Folded, its content stays mounted but hidden, so nothing in it loses state.
 */
export function ThreadSidePanel({
  dealPanel,
  ...props
}: ThreadContextProps & {
  /** Chat by deal: the documents grouped by deal, once the conversation has a deal or a "Thiết kế" message. */
  dealPanel?: Omit<DealPanelProps, "contexts" | "contractOrders"> | null | undefined;
}) {
  // Open on the server and in the first render; the stored choice is read after mount (no hydration mismatch).
  const [collapsed, setCollapsed] = useLocalStorage<boolean>(
    STORAGE_KEYS.storefrontChatPanelCollapsed,
    false,
    { initializeWithValue: false },
  );
  return (
    <TooltipProvider delayDuration={200}>
      <aside
        aria-label={T.title}
        className={cn(
          "bg-bg-surface border-border-default hidden shrink-0 flex-col border-l lg:flex",
          collapsed ? "w-10 items-center py-2" : "w-72 gap-4 overflow-y-auto p-4 xl:w-80",
        )}
      >
        {collapsed ? (
          <PanelToggle collapsed onToggle={() => setCollapsed(false)} />
        ) : (
          <div className="-mt-1 -mr-2 flex items-center justify-between gap-2">
            <h2 className="font-display text-ink-primary text-sm font-semibold">{T.title}</h2>
            <PanelToggle collapsed={false} onToggle={() => setCollapsed(true)} />
          </div>
        )}
        <div className={cn("flex flex-col gap-4", collapsed && "hidden")}>
          {dealPanel ? (
            <DealPanel
              {...dealPanel}
              contexts={shownContexts(props.conversation.contexts)}
              contractOrders={props.contractOrders}
            />
          ) : (
            <ThreadDocuments
              rows={contextRowsOf(props.conversation.contexts, props.contractOrders)}
            />
          )}
          <ThreadContextActions {...props} />
        </div>
      </aside>
    </TooltipProvider>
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
