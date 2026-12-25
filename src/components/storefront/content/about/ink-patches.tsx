"use client";

import { ABOUT } from "@/content/pages/about";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { useShownInk } from "../../home/page-ink";
import css from "./press.module.css";

/**
 * The patches in the sheet's margin, one an ink, by which a printer checks each of them. Unchecked, its ink is not on
 * the sheet yet (press.module.css); that works without a script, only the names need one.
 */
export function InkPatches() {
  const hydrated = useHydrated();
  const ink = useShownInk();
  const { inks, hint, second } = ABOUT.sheet;
  const patches = [
    { which: "first", name: ink, colour: "bg-[var(--tried-ink)]" },
    {
      which: "second",
      name: second[ink],
      colour: "m-ink-across bg-[var(--tried-second)] [--m-pass:120ms] [--m-wait:250ms]",
    },
  ];
  return (
    <fieldset aria-describedby="ink-patches-hint">
      <legend className="text-read">{inks}</legend>
      <div className="my-2 flex gap-x-8">
        {patches.map(({ which, name, colour }) => (
          <label
            key={which}
            className="text-read flex min-h-11 cursor-pointer items-center gap-x-3"
          >
            <span className={css.patch}>
              <input type="checkbox" defaultChecked data-ink={which} />
              <span className={colour} />
            </span>
            <span className={cn(!hydrated && "[[data-tried=own]_&]:invisible")}>{name}</span>
          </label>
        ))}
      </div>
      <p id="ink-patches-hint" className="text-ink-secondary text-support text-pretty">
        {hint}
      </p>
    </fieldset>
  );
}
