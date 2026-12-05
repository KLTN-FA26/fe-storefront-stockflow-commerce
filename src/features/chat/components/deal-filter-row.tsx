"use client";

import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";

import { cn } from "@/lib/cn";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { DEAL_CHIPS_MAX, DEAL_DESIGN_KEY, dealNameOf, dealsInOrder } from "../deal-selectors";

import { DealDot, useDealTone } from "./deal-tag";

import type { ChatDeal, ChatDeals } from "../types";

interface DealFilterRowProps {
  deals: ChatDeals;
  /** The deal key (or `DESIGN`) the thread is filtered by; null for "Tất cả". */
  active: string | null;
  onChange: (key: string | null) => void;
}

const CHIP =
  "border-border-default bg-bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary focus-visible:ring-accent inline-flex h-8 max-w-80 min-w-0 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] transition-colors focus-visible:ring-2 focus-visible:outline-none";
const CHIP_ON =
  "border-accent bg-accent text-ink-inverse hover:border-accent hover:text-ink-inverse";

function Count({ n, on }: { n: number; on: boolean }) {
  return (
    <span className={cn("text-xs tabular-nums", on ? "text-ink-inverse/80" : "text-ink-tertiary")}>
      {n}
    </span>
  );
}

function Chip({
  on,
  onClick,
  children,
  label,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={label}
      onClick={onClick}
      className={cn(CHIP, on && CHIP_ON)}
    >
      {children}
    </button>
  );
}

function DealName({ deal }: { deal: ChatDeal }) {
  const tone = useDealTone(deal.key);
  return (
    <>
      <DealDot tone={tone} />
      <span className="truncate font-mono text-xs tabular-nums">{dealNameOf(deal)}</span>
    </>
  );
}

/**
 * "Tất cả | <deal chips> | Thiết kế" above the thread (owner decision): one chip per deal under four, from four the
 * deals fold into one "Giao dịch n ▾" menu. Counts are the BE's (`messageCount`): what each filter returns.
 */
export function DealFilterRow({ deals, active, onChange }: DealFilterRowProps) {
  const ordered = dealsInOrder(deals.deals);
  const folded = ordered.length > DEAL_CHIPS_MAX;
  const chosen = ordered.find((deal) => deal.key === active) ?? null;
  const pick = (key: string) => onChange(active === key ? null : key);
  return (
    <div
      role="toolbar"
      aria-label={T.filterLabel}
      className="bg-bg-surface border-border-default flex items-center gap-1.5 overflow-x-auto border-b px-4 py-2 sm:px-6"
    >
      <Chip on={active === null} onClick={() => onChange(null)} label={T.all}>
        {T.all}
        <Count n={deals.total ?? 0} on={active === null} />
      </Chip>
      {folded ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn(CHIP, chosen && CHIP_ON)}>
              {chosen ? <DealName deal={chosen} /> : T.dealsMenu(ordered.length)}
              <ChevronDown aria-hidden className="size-3.5 shrink-0" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-72">
            {ordered.map((deal) => (
              <DropdownMenuItem
                key={deal.key}
                onSelect={() => pick(deal.key)}
                className="min-h-9 gap-2"
              >
                <DealName deal={deal} />
                <span className="ml-auto flex items-center gap-2">
                  <Count n={deal.messageCount ?? 0} on={false} />
                  <Check
                    aria-hidden
                    className={cn("size-4", deal.key === active ? "opacity-100" : "opacity-0")}
                  />
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        ordered.map((deal) => (
          <Chip
            key={deal.key}
            on={active === deal.key}
            onClick={() => pick(deal.key)}
            label={dealNameOf(deal)}
          >
            <DealName deal={deal} />
            <Count n={deal.messageCount ?? 0} on={active === deal.key} />
          </Chip>
        ))
      )}
      <Chip on={active === DEAL_DESIGN_KEY} onClick={() => pick(DEAL_DESIGN_KEY)} label={T.design}>
        <DealDot tone="neutral" />
        {T.design}
        <Count n={deals.design?.messageCount ?? 0} on={active === DEAL_DESIGN_KEY} />
      </Chip>
    </div>
  );
}
