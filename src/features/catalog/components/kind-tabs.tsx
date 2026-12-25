"use client";

import { deskTab } from "@/components/storefront/desk/desk-page";

import type { KindId } from "../kinds";

const count = "text-ink-secondary text-note font-normal tabular-nums";

/** The kinds of goods on the foot of the catalogue's cover, each with how many of it there are. */
export function KindTabs({
  kinds,
  total,
  active,
  onChange,
}: {
  kinds: readonly { id: KindId; name: string; cards: readonly unknown[] }[];
  total: number;
  active: KindId | null;
  onChange: (kind: KindId | null) => void;
}) {
  return (
    <div role="group" aria-label="Loại sản phẩm" className="flex gap-7 overflow-x-auto">
      <button
        type="button"
        aria-pressed={active === null}
        className={deskTab}
        onClick={() => onChange(null)}
      >
        Tất cả <span className={count}>{total}</span>
      </button>
      {kinds.map(({ id, name, cards }) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          className={deskTab}
          onClick={() => onChange(id)}
        >
          {name} <span className={count}>{cards.length}</span>
        </button>
      ))}
    </div>
  );
}
