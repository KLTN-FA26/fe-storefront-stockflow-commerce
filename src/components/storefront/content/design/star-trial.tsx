"use client";

import { type ReactNode, useId } from "react";

import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { cta } from "../../cta";
import { inkCalled, INKS, SEASONAL } from "../../home/cup-demo-artwork";
import { useShownInk } from "../../home/page-ink";
import { LIGHTS } from "./lights";
import { LINES, placed, viewBox } from "./template";
import css from "./trial.module.css";
import { useStar } from "./use-star";

const { trial: TRIAL } = DESIGN_GUIDE;

/** Each line as it is drawn on the sheet. */
const MARKS = {
  OUTSIDE_PRINT_AREA: <path d="M1.5 1.5H34.5V16.5H1.5Z" fill="none" strokeWidth="2" />,
  CROSSES_SAFE_AREA: <path d="M0 9H36" strokeWidth="2.5" strokeDasharray="7 4" />,
  ON_SEAM: (
    <path
      d="M1 14.5L10 3.5M9.5 14.5L18.5 3.5M18 14.5L27 3.5M26.5 14.5L35.5 3.5"
      strokeWidth="2.5"
    />
  ),
} as const;

const FRAME = "M-11 -11V-14.5H-7.5M7.5 -14.5H11V-11M11 17.5V21H7.5M-7.5 21H-11V17.5";

/**
 * The star of the print is a piece one can move over the whole sheet, and the page finds what the check of the design
 * tool finds, in its words. `print` lies under the star, `lines` over it.
 */
export function StarTrial({ print, lines }: { print: ReactNode; lines: ReactNode }) {
  const id = useId();
  const hydrated = useHydrated();
  const kind = INKS.indexOf(inkCalled(useShownInk())) < SEASONAL ? "star" : "sun";
  const light = LIGHTS[kind];
  const { stage, rule, pressed, moving, found, send, grip } = useStar(light);
  const wordsOf = (broken: typeof rule) =>
    TRIAL.rules.find((each) => each.rule === broken) ?? TRIAL.pass;
  const { verdict, why } = wordsOf(rule);
  const said = found && wordsOf(found.rule);
  const { name, hint, keys } = TRIAL.piece[kind];
  const start = placed(light.places[0]);
  const wearing = !hydrated && "[[data-tried=own]_&]:invisible";

  return (
    <div className={css.trial} data-rule={rule ?? undefined} data-moving={moving || undefined}>
      <div ref={stage} className={cn(css.stage, "top-[52.5%] right-0 -translate-y-1/2")}>
        {print}
        <svg aria-hidden="true" viewBox={viewBox} className={cn(css.drawing, wearing)}>
          <clipPath id={`${id}-print`}>
            <path d={LINES.print} />
          </clipPath>
          <g clipPath={`url(#${id}-print)`}>
            <path
              data-star=""
              d={light.path}
              transform={start}
              fill={kind === "star" ? "var(--stock-white)" : "var(--tried-second)"}
              className={css.star}
            />
          </g>
        </svg>
        {lines}
        {/* What lies past the print area is not printed: there only the star's shape is left. */}
        <svg aria-hidden="true" viewBox={viewBox} className={cn(css.drawing, wearing)}>
          <clipPath id={`${id}-past`}>
            <path d={LINES.outside} clipRule="evenodd" />
          </clipPath>
          <g clipPath={`url(#${id}-past)`}>
            <path data-star="" d={light.path} transform={start} className={css.lost} />
          </g>
          <path data-star="" d={FRAME} transform={start} className={css.frame} />
        </svg>
        <button
          type="button"
          aria-label={name}
          aria-describedby={`${id}-hint ${id}-keys`}
          className={css.grip}
          {...grip}
        />
      </div>

      <div className="absolute top-[calc(14*var(--u))] w-[calc(18.5*var(--u))]">
        <p className={cn("heading-page text-page-title", css.verdict)}>{verdict}</p>
        <p className="text-lead mt-2 text-pretty">{why}</p>
      </div>
      <p role="status" className="sr-only">
        {said ? `${said.verdict}. ${said.why}` : null}
      </p>

      <div className="absolute right-0 bottom-[calc(1.9*var(--u))] w-(--wide) text-center">
        <p id={`${id}-hint`} className="text-support [@media(scripting:none)]:invisible">
          {hint}
        </p>
        <p id={`${id}-keys`} className="sr-only">
          {keys}
        </p>
        <ul className="mt-[calc(0.9*var(--u))] flex justify-center gap-x-3">
          {TRIAL.rules.map(({ rule: each, name: part }) => {
            const on = pressed === each;
            return (
              <li key={each}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => send(on ? "HOME" : each)}
                  className={cta({ look: on ? "solid" : "outline" })}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 36 18"
                    className="h-[1.125em] w-[2.25em]"
                    stroke="currentColor"
                  >
                    {MARKS[each]}
                  </svg>
                  {part}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
