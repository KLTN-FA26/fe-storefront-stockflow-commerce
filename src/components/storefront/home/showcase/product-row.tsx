"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { type KeyboardEvent, useRef } from "react";

import css from "../product-showcase.module.css";
import type { ShelfProduct } from "./facts";
import type { Bodies } from "./stage";

export const tabOf = (code: string) => `shelf-${code}`;

/**
 * The products as what they are pressed at: a button round each, where it stands or is on its way to. One of them is in
 * front, so they are a list of tabs; what is said of it stands in `panel`.
 */
export function ProductRow({
  products,
  chosen,
  bodies,
  panel,
  onChoose,
}: {
  products: readonly ShelfProduct[];
  chosen: number;
  /** Empty until the stage is laid out. */
  bodies: readonly Bodies[];
  panel: string;
  onChoose: (index: number, told: boolean) => void;
}) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = products.length;
  const walk = (event: KeyboardEvent) => {
    const next = {
      ArrowRight: (chosen + 1) % count,
      ArrowLeft: (chosen + count - 1) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChoose(next, true);
    tabs.current[next]?.focus({ preventScroll: true });
  };
  return (
    <div data-copy="row">
      <div role="tablist" aria-labelledby="shelf-title" onKeyDown={walk}>
        {products.map(({ code, name }, index) => (
          <button
            key={code}
            ref={(node) => {
              tabs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={tabOf(code)}
            aria-controls={panel}
            aria-selected={index === chosen}
            tabIndex={index === chosen ? 0 : -1}
            className={css.product}
            style={bodies[index]?.[index === chosen ? "front" : "home"]}
            onClick={() => onChoose(index, true)}
          >
            <span className="text-note">{name}</span>
          </button>
        ))}
      </div>
      <div className={css.turns}>
        <button
          type="button"
          aria-label="Sản phẩm trước"
          onClick={() => onChoose((chosen + count - 1) % count, false)}
        >
          <ArrowLeft aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Sản phẩm sau"
          onClick={() => onChoose((chosen + 1) % count, false)}
        >
          <ArrowRight aria-hidden />
        </button>
      </div>
    </div>
  );
}
