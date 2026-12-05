"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";

import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";

import { cn } from "@/lib/cn";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  DEAL_CHIPS_MAX,
  DEAL_DESIGN_KEY,
  dealChipsThatFit,
  dealNameOf,
  dealsInOrder,
} from "../deal-selectors";

import { DealDot, useDealTone } from "./deal-tag";

import type { ChatDeal, ChatDeals } from "../types";

interface DealFilterRowProps {
  deals: ChatDeals;
  /** The deal key (or `DESIGN`) the thread is filtered by; null for "Tất cả". */
  active: string | null;
  onChange: (key: string | null) => void;
}

const CHIP =
  "border-border-default bg-bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary focus-visible:ring-accent inline-flex h-7 max-w-80 min-w-0 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] transition-colors focus-visible:ring-2 focus-visible:outline-none";
const CHIP_ON =
  "border-accent bg-accent text-ink-inverse hover:border-accent hover:text-ink-inverse";

/** A deal chip never laid out yet (folded before it was measured) counts as the widest a chip gets. */
const UNMEASURED_CHIP = 320;
const UNMEASURED_MORE = 56;
const MORE_KEY = "+more";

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
  dealKey,
  ref,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  label: string;
  /** A deal chip's key, read when the row measures what fits. */
  dealKey?: string;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <button
      ref={ref}
      data-deal-chip={dealKey}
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

/** Deals behind one chip: "Giao dịch n ▾" or "+n ▾", or the chosen deal's name when it is one of them. */
function DealMenu({
  deals,
  active,
  label,
  onPick,
  triggerRef,
}: {
  deals: readonly ChatDeal[];
  active: string | null;
  label: string;
  onPick: (key: string) => void;
  triggerRef?: Ref<HTMLButtonElement>;
}) {
  const chosen = deals.find((deal) => deal.key === active) ?? null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button ref={triggerRef} type="button" className={cn(CHIP, "shrink", chosen && CHIP_ON)}>
          {chosen ? <DealName deal={chosen} /> : label}
          <ChevronDown aria-hidden className="size-3.5 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        {deals.map((deal) => (
          <DropdownMenuItem
            key={deal.key}
            onSelect={() => onPick(deal.key)}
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
  );
}

const widthOf = (element: Element | null | undefined) =>
  element?.getBoundingClientRect().width ?? 0;

/**
 * How many deal chips fit the row, measured whenever the row or its content changes size. A chip once laid out keeps
 * its width in a cache, so a chip folded away (not displayed, 0 wide) still counts at its real width and the count
 * settles instead of flipping. Nothing measured (the server, jsdom) shows every chip.
 */
function useChipsThatFit(deals: readonly ChatDeal[], enabled: boolean) {
  const rowRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const allRef = useRef<HTMLButtonElement>(null);
  const designRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const widths = useRef(new Map<string, number>());
  const [fit, setFit] = useState<number | null>(null);
  const keys = deals.map((deal) => deal.key).join("|");
  useEffect(() => {
    const row = rowRef.current;
    const content = contentRef.current;
    if (!enabled || !row || !content || typeof ResizeObserver === "undefined") return;
    const order = keys ? keys.split("|") : [];
    const measure = () => {
      const style = getComputedStyle(row);
      const available =
        row.clientWidth -
        (parseFloat(style.paddingLeft) || 0) -
        (parseFloat(style.paddingRight) || 0);
      content.querySelectorAll<HTMLElement>("[data-deal-chip]").forEach((chip) => {
        const width = widthOf(chip);
        if (width > 0 && chip.dataset.dealChip) widths.current.set(chip.dataset.dealChip, width);
      });
      const more = widthOf(moreRef.current);
      if (more > 0) widths.current.set(MORE_KEY, more);
      setFit(
        dealChipsThatFit({
          available,
          gap: parseFloat(getComputedStyle(content).columnGap) || 0,
          all: widthOf(allRef.current),
          design: widthOf(designRef.current),
          more: widths.current.get(MORE_KEY) ?? UNMEASURED_MORE,
          deals: order.map((key) => widths.current.get(key) ?? UNMEASURED_CHIP),
        }),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(content);
    return () => observer.disconnect();
  }, [enabled, keys]);
  return {
    fit: enabled && fit !== null ? Math.min(fit, deals.length) : deals.length,
    rowRef,
    contentRef,
    allRef,
    designRef,
    moreRef,
  };
}

/**
 * "Tất cả | <deal chips> | Thiết kế" above the thread (owner decision): one chip per deal under four, from four the
 * deals fold into one "Giao dịch n ▾" menu. The row never scrolls (owner, 2026-12-05): chips with no room fold into a
 * "+n ▾" menu of the same kind. Counts are the BE's (`messageCount`): what each filter returns.
 */
export function DealFilterRow({ deals, active, onChange }: DealFilterRowProps) {
  const ordered = dealsInOrder(deals.deals);
  const folded = ordered.length > DEAL_CHIPS_MAX;
  const { fit, rowRef, contentRef, allRef, designRef, moreRef } = useChipsThatFit(ordered, !folded);
  const shown = ordered.slice(0, fit);
  const rest = ordered.slice(fit);
  const pick = (key: string) => onChange(active === key ? null : key);
  return (
    <div
      ref={rowRef}
      role="toolbar"
      aria-label={T.filterLabel}
      className="bg-bg-surface border-border-default overflow-hidden border-b px-4 py-1.5 sm:px-6"
    >
      <div ref={contentRef} className="flex w-max max-w-full items-center gap-1.5">
        <Chip ref={allRef} on={active === null} onClick={() => onChange(null)} label={T.all}>
          {T.all}
          <Count n={deals.total ?? 0} on={active === null} />
        </Chip>
        {folded ? (
          <DealMenu
            deals={ordered}
            active={active}
            label={T.dealsMenu(ordered.length)}
            onPick={pick}
          />
        ) : (
          <>
            {shown.map((deal) => (
              <Chip
                key={deal.key}
                dealKey={deal.key}
                on={active === deal.key}
                onClick={() => pick(deal.key)}
                label={dealNameOf(deal)}
              >
                <DealName deal={deal} />
                <Count n={deal.messageCount ?? 0} on={active === deal.key} />
              </Chip>
            ))}
            {rest.length > 0 ? (
              <DealMenu
                deals={rest}
                active={active}
                label={shown.length === 0 ? T.dealsMenu(rest.length) : T.moreDeals(rest.length)}
                onPick={pick}
                triggerRef={moreRef}
              />
            ) : null}
          </>
        )}
        <Chip
          ref={designRef}
          on={active === DEAL_DESIGN_KEY}
          onClick={() => pick(DEAL_DESIGN_KEY)}
          label={T.design}
        >
          <DealDot tone="neutral" />
          {T.design}
          <Count n={deals.design?.messageCount ?? 0} on={active === DEAL_DESIGN_KEY} />
        </Chip>
      </div>
    </div>
  );
}
