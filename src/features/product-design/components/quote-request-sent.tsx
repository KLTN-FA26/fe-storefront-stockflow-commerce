"use client";

import { Check } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { Button } from "@/components/ui/button";

import type { ProjectQuoteRequest } from "../types";

/**
 * The ask went through: a new request, or the open one changed; and the two places it goes on in: its own page among the
 * quotes, and the conversation about its project, where the BE posts its card (16 §4.2). Neither is offered to who is
 * there already: asked from a conversation, the customer is talking to us and has the card before them (UX round 3 K14).
 */
export function QuoteRequestSent({
  updated,
  request: { id, projectId, merge },
}: {
  updated: boolean;
  /** `merge`: the ask went to a live quote and waits for us (flow audit §4.3). */
  request: Pick<ProjectQuoteRequest, "id" | "projectId" | "merge">;
}) {
  const waiting = merge?.state === "PENDING";
  // Read from the location, not usePathname: this state only ever renders on the client, after a send.
  const pathname = typeof window === "undefined" ? "" : window.location.pathname;
  const inChat =
    pathname === STORE_ROUTES.chat.list || pathname.startsWith(`${STORE_ROUTES.chat.list}/`);
  const itsPage = STORE_ROUTES.account.quotes.request(projectId, id);
  const button = "min-h-11 px-4";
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
        <div className="flex flex-wrap gap-3">
          {pathname === itsPage ? null : (
            <Button asChild variant="outline" className={button}>
              <Link href={itsPage}>Xem yêu cầu</Link>
            </Button>
          )}
          <Button asChild variant="outline" className={button}>
            <Link href={STORE_ROUTES.chat.about("DESIGN_PROJECT", projectId)}>Chat tư vấn</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
