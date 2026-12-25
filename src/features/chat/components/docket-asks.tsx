"use client";

import { askNote } from "../asks";
import { messageDealOf } from "../deal-selectors";

import { Button } from "@/components/ui/button";

import { useDealGoods } from "./deal-tag";
import { GoodsWindows } from "./goods-windows";
import { messageElementId } from "./thread-log";
import { useOnScreen } from "./use-on-screen";

import type { Ask } from "../asks";
import type { ChatDeal } from "../types";

export type JumpTo = (target: { id: string; seq: number }) => void;

/** The one button of a paper that stands out. */
const SOLID = "[data-slot=button][data-variant=default]";

/** What the customer has to do next: solid only while the paper it means does not show its own solid button. */
export function NextStep({ ask, onJump }: { ask: Ask; onJump: JumpTo }) {
  const seen = useOnScreen(messageElementId(ask.messageId), SOLID);
  return (
    <Button
      type="button"
      variant={seen ? "outline" : "default"}
      onClick={() => onJump({ id: ask.messageId, seq: ask.seq })}
      className="w-full"
    >
      {ask.label}
    </Button>
  );
}

function DealWindow({ deal }: { deal: ChatDeal }) {
  const { goods, name } = useDealGoods(messageDealOf(deal));
  return (
    <>
      <GoodsWindows goods={goods} most={1} sizes="36px" className="size-9 shrink-0" />
      <span className="sr-only">{name}: </span>
    </>
  );
}

/** Everything else that waits, one line each, leading to its paper; of another deal, with a picture of that deal. */
export function OtherAsks({
  asks,
  deals,
  shown,
  onJump,
}: {
  asks: readonly Ask[];
  deals: readonly ChatDeal[];
  shown: ChatDeal;
  onJump: JumpTo;
}) {
  if (asks.length === 0) return null;
  return (
    <section aria-label="Việc khác đang chờ Quý khách">
      <h3 className="text-note text-ink-secondary">Cũng đang chờ Quý khách</h3>
      <ul className="mt-1">
        {asks.map((ask) => {
          const other = deals.find(({ key }) => key === ask.deal && key !== shown.key);
          const note = askNote(ask);
          return (
            <li key={ask.messageId}>
              <button
                type="button"
                onClick={() => onJump({ id: ask.messageId, seq: ask.seq })}
                className="hover:bg-bg-subtle text-note -mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-3 rounded-[var(--r-sm)] px-2 py-1.5 text-left transition-colors"
              >
                {other ? <DealWindow deal={other} /> : null}
                <span className="min-w-0 text-pretty tabular-nums">
                  <span className="font-semibold underline underline-offset-4">{ask.label}</span>
                  {note ? `, ${note}` : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
