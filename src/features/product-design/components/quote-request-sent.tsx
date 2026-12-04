"use client";

import { CheckCircle2, MessageCircle } from "lucide-react";
import Link from "next/link";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/product-design-quote-request-sent-text";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { ACTION_BUTTON } from "./quote-request-status";

import type { QuoteMergeAsk } from "@/lib/domain/quote-merge-ask";

/**
 * The ask went through: a new request ("Đã gửi yêu cầu, Sale sẽ liên hệ qua chat"), or the open one
 * changed ("Đã cập nhật yêu cầu"); "Chat với Sale" opens the conversation about the project the
 * request is for, where the BE posts the request's card (16 §4.2) - offered only outside the chat: asked from a
 * conversation, the customer is already talking to Sales (UX round 3 K14).
 */
export function QuoteRequestSent({
  updated,
  projectId,
  merge,
}: {
  updated: boolean;
  projectId: string;
  /** Flow audit §4.3: the ask went to a live quote and waits for Sales. */
  merge?: QuoteMergeAsk | null | undefined;
}) {
  const waiting = merge?.state === "PENDING";
  // Read from the location, not usePathname: this state only ever renders on the client, after a send.
  const pathname = typeof window === "undefined" ? "" : window.location.pathname;
  const inChat =
    pathname === STORE_ROUTES.chat.list || pathname.startsWith(`${STORE_ROUTES.chat.list}/`);
  return (
    <div className="grid gap-3">
      <div
        role="status"
        className="bg-positive/10 text-positive border-positive/30 flex gap-2.5 rounded-[var(--r-md)] border px-3.5 py-2.5 text-sm"
      >
        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
        <p>
          <strong className="text-ink-primary">
            {waiting
              ? M.waiting(merge.quoteNumber) + "."
              : updated
                ? FLOW_TEXT.quoteRequestSentText1
                : FLOW_TEXT.quoteRequestSentText2}
          </strong>{" "}
          {waiting
            ? M.waitingHint
            : updated
              ? FLOW_TEXT.quoteRequestSentText3
              : FLOW_TEXT.quoteRequestSentText4}
        </p>
      </div>
      {inChat ? null : (
        <Button asChild variant="outline" className={cn(ACTION_BUTTON, "justify-self-start")}>
          <Link href={STORE_ROUTES.chat.about("DESIGN_PROJECT", projectId)}>
            <MessageCircle aria-hidden className="size-4" />
            {CHAT_WITH_SALES}
          </Link>
        </Button>
      )}
    </div>
  );
}
