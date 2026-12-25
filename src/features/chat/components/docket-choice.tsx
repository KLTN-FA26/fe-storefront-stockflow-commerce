"use client";

import { cn } from "@/lib/cn";

import { DEAL_DESIGN_KEY, dealsInOrder, messageDealOf } from "../deal-selectors";
import { dayMonth } from "../when";

import { useDealGoods } from "./deal-tag";
import { GoodsWindows } from "./goods-windows";

import type { ChatDeal, ChatDeals } from "../types";

function DealButton({
  deal,
  chosen,
  shown,
  waits,
  onChoose,
}: {
  deal: ChatDeal;
  chosen: boolean;
  /** Its docket is the one lying open below, chosen or not. */
  shown: boolean;
  /** Something in it waits for the customer. */
  waits: boolean;
  onChoose: () => void;
}) {
  const { goods, name, day } = useDealGoods(messageDealOf(deal));
  // The same goods are often ordered again: the day tells two such orders apart.
  const when = day ? dayMonth(day) : null;
  const label = when ? `${name}, ngày ${when}` : name;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      aria-current={shown ? "true" : undefined}
      aria-label={waits ? `${label}, đang chờ Quý khách` : label}
      title={label}
      onClick={onChoose}
      className="group/deal relative"
    >
      <GoodsWindows
        goods={goods}
        most={1}
        sizes="48px"
        className={cn(
          "outline-ink-primary big:size-12 size-10 rounded-[var(--r-sm)] outline-offset-2",
          chosen && "outline-2",
        )}
      />
      {waits ? (
        <span
          aria-hidden="true"
          className="bg-stock-kraft ring-bg-surface absolute -top-1 -right-1 size-3 rounded-full ring-2"
        />
      ) : null}
      <span
        className={cn(
          "text-note mt-1 block leading-none tabular-nums underline-offset-4 group-hover/deal:underline",
          chosen && "font-semibold",
        )}
      >
        {when ?? "\u00a0"}
      </span>
    </button>
  );
}

const word =
  "text-note big:h-12 h-8 underline-offset-8 hover:underline aria-pressed:font-semibold aria-pressed:underline";

/**
 * The deals of a conversation side by side, small. Choosing one opens its docket and leaves in the talk only what was
 * said about it (chat by deal); "Tất cả" shows everything again.
 */
export function DocketChoice({
  deals,
  filter,
  shown,
  waiting,
  onFilter,
}: {
  deals: ChatDeals;
  filter: string | null;
  /** The deal whose docket is open. */
  shown: string;
  /** The deals with something that waits for the customer. */
  waiting: ReadonlySet<string | null>;
  onFilter: (key: string | null) => void;
}) {
  const designs = deals.design?.messageCount ?? 0;
  if (deals.deals.length + (designs > 0 ? 1 : 0) < 2) return null;
  const toggle = (key: string) => onFilter(filter === key ? null : key);
  return (
    <div
      role="group"
      aria-label="Lọc trò chuyện theo đơn"
      className="big:flex-row big:gap-5 flex flex-col gap-2"
    >
      <span className="flex shrink-0 gap-4">
        <button
          type="button"
          aria-pressed={filter === null}
          onClick={() => onFilter(null)}
          className={word}
        >
          Tất cả
        </button>
        {designs > 0 ? (
          <button
            type="button"
            aria-pressed={filter === DEAL_DESIGN_KEY}
            onClick={() => toggle(DEAL_DESIGN_KEY)}
            className={word}
          >
            Thiết kế
          </button>
        ) : null}
      </span>
      <span className="flex flex-wrap items-start gap-x-4 gap-y-3">
        {dealsInOrder(deals.deals).map((deal) => (
          <DealButton
            key={deal.key}
            deal={deal}
            chosen={filter === deal.key}
            shown={shown === deal.key}
            waits={waiting.has(deal.key)}
            onChoose={() => toggle(deal.key)}
          />
        ))}
      </span>
    </div>
  );
}
