"use client";

import { deskTab } from "@/components/storefront/desk/desk-page";

import type { KindId } from "../kinds";

/** The kinds of goods over the stage, by name alone: one of them is always the one that stands there. */
export function KindTabs({
  kinds,
  active,
  onChange,
}: {
  kinds: readonly { id: KindId; name: string }[];
  active: KindId;
  onChange: (kind: KindId) => void;
}) {
  return (
    <div role="group" aria-label="Loại sản phẩm" className="flex flex-wrap gap-x-7">
      {kinds.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={active === id}
          className={deskTab}
          onClick={() => onChange(id)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
