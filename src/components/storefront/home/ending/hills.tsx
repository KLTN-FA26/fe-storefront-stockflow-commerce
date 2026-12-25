import type { CSSProperties } from "react";

import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { Fields } from "./fields";
import css from "./hills.module.css";
import { Lamp } from "./lamp";
import { PRINT } from "./print-lines";

/**
 * The print of the cup as wide as the window, from the sky with its star over the hills to where the ink ends: the way
 * from the ink to the bare paper the name stands on. A picture only; nothing is written on it.
 */
export function Hills() {
  return (
    <div
      data-head="tried"
      {...onTone("tried")}
      aria-hidden="true"
      className={cn("bg-bg-surface", css.hills)}
    >
      <svg
        viewBox={PRINT.viewBox}
        style={{ "--wide": PRINT.size.wide, "--high": PRINT.size.high } as CSSProperties}
      >
        {(["paper", "second", "ink"] as const).map((colour) => (
          <Fields key={colour} className={css[colour]} paths={PRINT[colour]} />
        ))}
        <Lamp
          star={<path className={css.paper} d={PRINT.star} />}
          sun={<circle className={css.second} {...PRINT.sun} />}
        />
      </svg>
    </div>
  );
}
