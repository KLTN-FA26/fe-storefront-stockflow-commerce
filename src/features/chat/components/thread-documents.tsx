"use client";

import Link from "next/link";
import { ChevronRight, Files, FileText } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { contextKindLabel } from "../labels";
import { contextHref } from "../selectors";
import type { ChatContext } from "../types";

interface ThreadDocumentsProps {
  /** The contexts the customer is shown (`shownContexts`). */
  contexts: readonly ChatContext[];
  /** Contract id → order id, so a contract chip opens its order's contract section. */
  contractOrders: Readonly<Record<string, string>>;
}

/**
 * "Chứng từ (n)": the documents the conversation is about, slid out in a side panel so a long list never pushes the
 * messages down. Each opens its own page when the customer has one.
 */
export function ThreadDocuments({ contexts, contractOrders }: ThreadDocumentsProps) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="min-h-11 rounded-[var(--r-md)] px-3">
          <Files aria-hidden className="size-4" />
          <span>
            Chứng từ <span className="tabular-nums">({contexts.length})</span>
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="bg-bg-surface w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-border-default border-b px-5 py-4">
          <SheetTitle className="font-display text-ink-primary text-base font-semibold">
            Chứng từ của cuộc trò chuyện
          </SheetTitle>
          <SheetDescription className="text-ink-secondary text-sm">
            Bấm vào một chứng từ để mở trang của nó.
          </SheetDescription>
        </SheetHeader>
        <ul aria-label="Chứng từ của cuộc trò chuyện" className="space-y-1 overflow-y-auto p-3">
          {contexts.map((context) => {
            const href = contextHref(context, contractOrders[context.refId]);
            const kind = contextKindLabel(context.kind);
            const text = `${kind}${context.label ? ` ${context.label}` : ""}`;
            const body = (
              <>
                <span
                  aria-hidden
                  className="bg-accent/10 text-accent flex size-9 shrink-0 items-center justify-center rounded-[var(--r-md)]"
                >
                  <FileText className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-ink-tertiary block text-xs">{kind}</span>
                  <span className="text-ink-primary block truncate text-sm font-medium">
                    {context.label ?? kind}
                  </span>
                </span>
              </>
            );
            return (
              <li key={context.id}>
                {href ? (
                  <Link
                    href={href}
                    aria-label={text}
                    className="hover:bg-bg-subtle focus-visible:ring-accent flex min-h-14 items-center gap-3 rounded-[var(--r-md)] px-3 py-2 focus-visible:ring-2 focus-visible:outline-none"
                  >
                    {body}
                    <ChevronRight aria-hidden className="text-ink-tertiary size-4 shrink-0" />
                  </Link>
                ) : (
                  <div aria-label={text} className="flex min-h-14 items-center gap-3 px-3 py-2">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
