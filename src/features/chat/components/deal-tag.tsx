"use client";

import { createContext, useContext } from "react";

import { cn } from "@/lib/cn";

import { DEAL_DESIGN_KEY, messageDealNameOf, type DealTone } from "../deal-selectors";

import type { ChatMessageDeal } from "../types";

/** A deal's dot: the one place its colour shows. */
const DOT: Record<DealTone, string> = {
  positive: "bg-positive",
  special: "bg-special",
  info: "bg-info",
  warning: "bg-warning",
  neutral: "bg-neutral",
};

/** Deal key → tone, from the conversation's deals (`dealTonesOf`); a deal it does not know is grey. */
const DealTonesContext = createContext<ReadonlyMap<string, DealTone>>(new Map());
export const DealTonesProvider = DealTonesContext.Provider;
export const useDealTone = (key: string): DealTone =>
  useContext(DealTonesContext).get(key) ?? "neutral";

export function DealDot({ tone, className }: { tone: DealTone; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-1.5 shrink-0 rounded-full", DOT[tone], className)}
    />
  );
}

/** A message's or a card's deal: a quiet pill with its dot and its numbers (or "Thiết kế"). */
export function DealTag({ deal, className }: { deal: ChatMessageDeal; className?: string }) {
  const tone = useDealTone(deal.key);
  const name = messageDealNameOf(deal);
  const design = deal.design === true || deal.key === DEAL_DESIGN_KEY;
  return (
    <span
      data-deal={deal.key}
      title={name}
      className={cn(
        "border-border-default bg-bg-surface text-ink-secondary inline-flex h-5 max-w-56 min-w-0 items-center gap-1.5 rounded-full border px-2 text-[0.6875rem] leading-none not-italic",
        className,
      )}
    >
      <DealDot tone={tone} />
      <span className={cn("truncate", !design && "font-mono tabular-nums")}>{name}</span>
    </span>
  );
}
