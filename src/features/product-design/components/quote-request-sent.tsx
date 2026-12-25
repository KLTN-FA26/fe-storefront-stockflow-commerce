"use client";

import { Check } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { Button } from "@/components/ui/button";

import type { QuoteMergeAsk } from "@/lib/domain/quote-merge-ask";

/**
 * The ask went through: a new request, or the open one changed; "Chat tư vấn" opens the conversation about the project
 * the request is for, where the BE posts the request's card (16 §4.2) - offered only outside the chat: asked from a
 * conversation, the customer is already talking to us (UX round 3 K14).
 */
export function QuoteRequestSent({
  updated,
  projectId,
  merge,
}: {
  updated: boolean;
  projectId: string;
  /** Flow audit §4.3: the ask went to a live quote and waits for us. */
  merge?: QuoteMergeAsk | null | undefined;
}) {
  const waiting = merge?.state === "PENDING";
  // Read from the location, not usePathname: this state only ever renders on the client, after a send.
  const pathname = typeof window === "undefined" ? "" : window.location.pathname;
  const inChat =
    pathname === STORE_ROUTES.chat.list || pathname.startsWith(`${STORE_ROUTES.chat.list}/`);
  return (
    <div className="grid gap-4">
      <p role="status" className="text-read flex items-start gap-3">
        <Check aria-hidden className="text-positive-ink mt-1 size-5 shrink-0" />
        {waiting
          ? `${M.waiting(merge.quoteNumber)}.`
          : updated
            ? "Đã cập nhật yêu cầu."
            : "Đã gửi yêu cầu. Nhân viên kinh doanh sẽ trả lời trong phần chat."}
      </p>
      {inChat ? null : (
        <Button asChild variant="outline" className="min-h-11 justify-self-start px-4">
          <Link href={STORE_ROUTES.chat.about("DESIGN_PROJECT", projectId)}>Chat tư vấn</Link>
        </Button>
      )}
    </div>
  );
}
