"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";

import css from "./windows.module.css";

import type { Hold } from "@/content/pages/order-process";

/** Five lines of one sentence: as large as the longest fits beside the line of ink, and all of them into the window. */
const line =
  "heading-page text-page-title lg:text-[length:min(4.7*var(--u),0.125*var(--h))] lg:whitespace-nowrap";

/**
 * What an order waits for, each beside a gap in the line. Say that one of them is done and the line is painted on
 * through it; when none is left open the order goes on.
 */
export function Holds({
  title,
  free,
  hint,
  items,
  at,
  parts,
  bridges,
  viewBox,
}: {
  title: string;
  free: string;
  /** Said under the title, before the lines it is about. */
  hint: string;
  items: readonly Hold[];
  /** Where each stands, as a share of the window's height. */
  at: readonly number[];
  /** The line as outlines: what is painted from the start, and what closes each gap. */
  parts: readonly string[];
  bridges: readonly string[];
  viewBox: string;
}) {
  const [done, setDone] = useState<readonly string[]>([]);
  const all = done.length === items.length;
  const turn = (matter: string) =>
    setDone((now) =>
      now.includes(matter) ? now.filter((each) => each !== matter) : [...now, matter],
    );
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox={viewBox}
        preserveAspectRatio="none"
        className={cn(css.line, css.comesIn, "[--corner:12%]")}
      >
        {parts.map((part) => (
          <path key={part} d={part} />
        ))}
        {bridges.map((bridge, i) => (
          <path
            key={bridge}
            d={bridge}
            className={cn(css.bridge, done.includes(items[i]!.matter) && css.closed)}
          />
        ))}
      </svg>
      <h2
        id="cham-title"
        aria-live="polite"
        className={cn(
          line,
          "lg:absolute lg:top-[16%] lg:left-[calc(50%-28.5*var(--u))] lg:-translate-y-1/2",
        )}
      >
        {all ? free : title}
      </h2>
      <p className="text-lead mt-2 lg:absolute lg:top-[calc(16%+0.6*min(4.7*var(--u),0.125*var(--h)))] lg:left-[calc(50%-28.5*var(--u))] lg:mt-0">
        {hint}
      </p>
      <ul className="max-lg:mt-8">
        {items.map(({ matter, open, done: closed }, i) => {
          const is = done.includes(matter);
          return (
            <li
              key={matter}
              className={cn(
                "py-3 lg:absolute lg:left-[calc(50%-28.5*var(--u))] lg:-translate-y-1/2 lg:py-0",
                css.hold,
              )}
              style={{ top: `${at[i]! * 100}%` }}
            >
              <span
                aria-hidden="true"
                className={cn(css.patch, css.bridge, is && css.closed, "lg:hidden")}
              />
              <button
                type="button"
                aria-pressed={is}
                onClick={() => turn(matter)}
                className={cn(line, "group cursor-pointer rounded-[var(--r-sm)] text-left")}
              >
                {matter}{" "}
                <span
                  className={cn(
                    "underline decoration-[0.03em] underline-offset-[0.16em] group-hover:decoration-[0.07em]",
                    is ? "font-normal" : "text-print-pale",
                  )}
                >
                  {is ? closed : open}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
