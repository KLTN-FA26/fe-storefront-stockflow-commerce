"use client";

import { useEffect, useRef } from "react";

import { KindFace, KindStrip, kindTile } from "@/components/storefront/kind-strip";

import type { KindId } from "../kinds";

/** The kinds as the filter of the list, with how many there are of each; `null` is all of them. */
export function KindTabs({
  kinds,
  total,
  active,
  onChange,
}: {
  kinds: readonly { id: KindId; name: string; count: number }[];
  total: number;
  active: KindId | null;
  onChange: (kind: KindId | null) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  // On a phone the line is longer than the window: the kind an address opens may stand outside it.
  useEffect(() => {
    group.current
      ?.querySelector("[aria-pressed=true]")
      ?.scrollIntoView?.({ block: "nearest", inline: "center" });
  }, [active]);
  return (
    <KindStrip>
      <div ref={group} role="group" aria-label="Loại sản phẩm" className="contents">
        {[{ id: null, name: "Tất cả", count: total }, ...kinds].map(({ id, name, count }) => (
          <button
            key={id ?? "all"}
            type="button"
            aria-pressed={active === id}
            className={kindTile}
            onClick={() => onChange(id)}
          >
            <KindFace name={name} count={count} all={id === null} />
          </button>
        ))}
      </div>
    </KindStrip>
  );
}
