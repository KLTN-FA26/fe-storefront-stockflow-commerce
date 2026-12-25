import { cn } from "@/lib/cn";

import css from "./rail.module.css";
import { STAGES } from "./stages";

/** Where the camera goes for each name on the rail. */
const PLACES = ["design", "quote", "print", "warehouse", "dock"] as const;

/** The five stages by name, how far the order has come, and the way past all of them (rail.ts turns the names into places). */
export function StageRail() {
  return (
    <>
      <ol
        data-rail
        data-at="0"
        aria-label="Các bước của một đơn hàng"
        className={cn("text-note", css.rail)}
      >
        <li aria-hidden className={css.line}>
          <span data-rail-fill />
        </li>
        {STAGES.map((stage, index) => (
          <li key={stage.id} data-step={index + 1}>
            <button type="button" data-go={PLACES[index]}>
              {stage.rail}
            </button>
          </li>
        ))}
        <li className={css.skip}>
          <button type="button" data-go="shelf">
            <span>Xem sản phẩm</span>
          </button>
        </li>
      </ol>
      <p data-told aria-live="polite" className="sr-only" />
    </>
  );
}
