"use client";

import { cn } from "@/lib/cn";

import { DEAL_DESIGN_KEY, dealNumbersOf } from "../deal-selectors";

import { GoodsWindows } from "./goods-windows";
import { useGoods } from "./use-goods";

import type { ChatMessageDeal } from "../types";
import type { Goods } from "./use-goods";

export interface DealGoods extends Goods {
  /** The goods as the customer knows them; the deal's numbers while they are not known. */
  name: string;
}

/** What a deal is about: the goods of its order, or of its quote while there is no order. */
export function useDealGoods(deal: ChatMessageDeal | null | undefined): DealGoods {
  const read = useGoods({ orderId: deal?.orderId, quoteId: deal?.quoteId });
  return { ...read, name: read.name ?? (deal ? dealNumbersOf(deal) : "") };
}

export const isDesignDeal = (deal: Pick<ChatMessageDeal, "key" | "design">) =>
  deal.design === true || deal.key === DEAL_DESIGN_KEY;

/** A deal in a line of words: its goods small on their ground, and their name. */
export function DealTag({ deal, className }: { deal: ChatMessageDeal; className?: string }) {
  const { goods, name } = useDealGoods(deal);
  return (
    <span
      data-deal={deal.key}
      className={cn("text-note inline-flex min-w-0 items-center gap-2 font-medium", className)}
    >
      {isDesignDeal(deal) ? null : (
        <GoodsWindows goods={goods} most={1} sizes="28px" className="size-7 shrink-0" />
      )}
      <span className="truncate">{name}</span>
    </span>
  );
}
