"use client";

import { cn } from "@/lib/cn";

import { DEAL_DESIGN_KEY } from "../deal-selectors";

import { useDealGoods } from "./deal-tag";
import { talkColumn } from "./talk-column";

import type { ChatMessageDeal } from "../types";

/** The talk shows only what was said about one deal: which one, and the way back to everything. */
export function FilterLine({
  tag,
  filter,
  onClear,
}: {
  tag: ChatMessageDeal | null;
  filter: string;
  onClear: () => void;
}) {
  const { name } = useDealGoods(tag);
  const about = filter === DEAL_DESIGN_KEY ? "thiết kế" : name;
  return (
    <div className="bg-bg-subtle">
      <p className={cn(talkColumn, "text-note flex min-h-11 flex-wrap items-center gap-x-4")}>
        <span>
          Chỉ hiện tin nhắn về <span className="font-semibold">{about || "đơn này"}</span>
        </span>
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 font-semibold underline underline-offset-4"
        >
          Xem tất cả
        </button>
      </p>
    </div>
  );
}
