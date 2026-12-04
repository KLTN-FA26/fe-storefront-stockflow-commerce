"use client";

import { ChevronLeft, Loader2, MessagesSquare } from "lucide-react";
import Link from "next/link";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/chat-chat-new-screen-text";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { contextKindLabel } from "../labels";

import { ChatEntryComposer } from "./chat-entry-composer";
import { useChatEntry } from "./use-chat-entry";

import type { ChatNewScreenProps } from "./use-chat-entry";

export { chatContextOf } from "./use-chat-entry";

export function ChatNewScreen({ kind, id, attach, open: openIntent }: ChatNewScreenProps) {
  const state = useChatEntry({ kind, id, attach, open: openIntent });
  const { canCreate, refusal, context, brokenLink, attachIntent, autoOpen } = state;

  if (autoOpen) {
    return (
      <section
        aria-labelledby="chat-new-title"
        role="status"
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center"
      >
        <Loader2 aria-hidden className="text-accent size-6 animate-spin" />
        <h1 id="chat-new-title" className="text-ink-primary text-base font-semibold">
          {attachIntent ? FLOW_TEXT.chatNewScreenText1 : FLOW_TEXT.chatNewScreenText2}
        </h1>
        {attachIntent ? (
          <p className="text-ink-secondary max-w-[46ch] text-sm">{FLOW_TEXT.chatNewScreenText3}</p>
        ) : null}
      </section>
    );
  }

  return (
    <section aria-labelledby="chat-new-title" className="flex min-h-0 flex-1 flex-col">
      <header className="bg-bg-surface border-border-default flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3 sm:px-6">
        <Link
          href={STORE_ROUTES.chat.list}
          aria-label={FLOW_TEXT.chatNewScreenText4}
          className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex size-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none lg:hidden"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 id="chat-new-title" className="font-display text-ink-primary text-base font-semibold">
            {P.projects}
          </h1>
          <p className="text-ink-tertiary text-xs">{FLOW_TEXT.chatNewScreenText5}</p>
        </div>
        {context ? (
          <span className="bg-accent/10 text-accent inline-flex items-center rounded-full px-3 py-1 text-xs font-medium">
            {FLOW_TEXT.chatNewScreenText6}
            {contextKindLabel(context.contextKind)}
          </span>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-8 text-center sm:px-6">
        <span
          aria-hidden
          className="bg-accent/10 text-accent flex size-16 items-center justify-center rounded-full"
        >
          <MessagesSquare className="size-7" />
        </span>
        <div className="space-y-1.5">
          <p className="font-display text-ink-primary text-lg font-semibold">
            {FLOW_TEXT.chatNewScreenText7}
          </p>
          <p className="text-ink-secondary mx-auto max-w-[46ch] text-sm leading-6">
            {context ? (
              <>
                {FLOW_TEXT.chatNewScreenText8}{" "}
                <span className="text-ink-primary font-medium">
                  {contextKindLabel(context.contextKind).toLowerCase()}
                </span>{" "}
                {FLOW_TEXT.chatNewScreenText9}
              </>
            ) : (
              FLOW_TEXT.chatNewScreenText10
            )}
          </p>
          {attachIntent ? (
            <p className="text-ink-secondary mx-auto max-w-[46ch] text-sm">
              {FLOW_TEXT.chatNewScreenText11}
            </p>
          ) : null}
        </div>
        <div className="w-full max-w-md space-y-2 text-left">
          {brokenLink ? (
            <Alert tone="warning" title={FLOW_TEXT.chatNewScreenText12}>
              {FLOW_TEXT.chatNewScreenText13}
            </Alert>
          ) : null}
          {refusal ? (
            <div role="alert" className="space-y-2">
              <Alert tone="danger" title={FLOW_TEXT.chatNewScreenText14}>
                {refusal.text}
              </Alert>
              {refusal.contextMissing ? (
                <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
                  <Link href={STORE_ROUTES.chat.new}>
                    {CHAT_WITH_SALES}
                    {FLOW_TEXT.chatNewScreenText15}
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : null}
          {!canCreate ? (
            <Alert tone="warning" title={FLOW_TEXT.chatNewScreenText16}>
              {FLOW_TEXT.chatNewScreenText17}
            </Alert>
          ) : null}
        </div>
      </div>

      {canCreate ? <ChatEntryComposer state={state} /> : null}
    </section>
  );
}
