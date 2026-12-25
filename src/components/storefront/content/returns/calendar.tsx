"use client";

import { useState, useSyncExternalStore } from "react";

import { FACTS } from "@/content/facts";
import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { DayField } from "./day-field";
import { dayAfter, namedDayAfter, today, type Day } from "./days";
import { Leaf } from "./leaf";
import board from "./warranty.module.css";

const DAYS = FACTS.returnWindowDays;
const never = () => () => undefined;

/**
 * Two kinds of drawing that wait further down the page and are too large for shell/first-paint.tsx: a letter of more
 * than 320 px, and a board's texture among drawn shapes. A browser builds a program for each when it first meets it, 40
 * to 60 ms: under the last leaf, where nobody sees them, that is while the page loads and not in mid-scroll.
 */
function Samples() {
  return (
    <span
      aria-hidden="true"
      className="heading-page text-bg-surface absolute top-[calc(6*var(--u))] right-[calc(4*var(--u))] text-[length:calc(22.4*var(--u))] leading-none before:content-['g']"
    >
      <i className={cn("absolute top-1/2 left-1/2 size-8", board.board)} />
    </span>
  );
}

/**
 * The days a customer has, as leaves torn off a calendar: every day before the last shows its number at the edge, the
 * last one lies on top and is the answer. The page is written once for everybody, so the dates come with the visitor's
 * clock: as if the goods had come today, or on the day they give.
 */
export function Calendar() {
  const { label, today: onToday, on, until } = RETURNS.deadline;
  const now = useSyncExternalStore<Day | null>(never, today, () => null);
  const [given, setGiven] = useState<Day | null>(null);
  const came = given ?? now;
  return (
    <div>
      {/* Another day is another stack of leaves: they are let go again. */}
      <div className="relative h-[calc(33*var(--u))]">
        <Samples />
        {Array.from({ length: DAYS - 1 }, (_, index) => (
          <Leaf key={`${given} ${index}`} index={index} count={DAYS}>
            <p
              aria-hidden="true"
              className="heading-page w-[calc(4.83*var(--u))] pt-[calc(1.5*var(--u))] text-center"
            >
              <span className="block text-[length:calc(2.25*var(--u))] leading-[1.15]">
                {index + 1}
              </span>
              <span className="mt-[calc(0.4*var(--u))] block text-[length:calc(1.12*var(--u))] font-medium tracking-normal">
                {came ? dayAfter(came, index + 1) : null}
              </span>
            </p>
          </Leaf>
        ))}
        <Leaf key={given} index={DAYS - 1} count={DAYS}>
          <div className="heading-page flex h-full flex-col items-center pt-[calc(1.4*var(--u))] text-center">
            <p>
              <span className="text-print-brick block text-[length:calc(18.86*var(--u))] leading-[calc(16.4*var(--u))] tabular-nums">
                {DAYS}
              </span>{" "}
              <span className="block text-[length:calc(1.84*var(--u))] leading-[1.25]">
                {label}
              </span>
            </p>
            <p
              aria-hidden={given !== null}
              className={cn("mt-[calc(1.9*var(--u))]", !came && "invisible")}
            >
              <span className="block text-[length:calc(1.3*var(--u))] leading-[1.4] font-normal tracking-normal">
                {given && given !== now ? on(dayAfter(given, 0)) : onToday}
              </span>{" "}
              <span className="text-print-brick block text-[length:calc(2.15*var(--u))] leading-[1.35]">
                {came ? until(namedDayAfter(came, DAYS)) : null}
              </span>
            </p>
          </div>
        </Leaf>
      </div>
      <div className="mt-[calc(1.4*var(--u))] ml-auto min-h-11 w-[calc(23*var(--u))]">
        {came && now ? <DayField day={came} now={now} onChange={setGiven} /> : null}
      </div>
      <p aria-live="polite" className="sr-only">
        {given ? `${on(dayAfter(given, 0))} ${until(namedDayAfter(given, DAYS))}` : null}
      </p>
    </div>
  );
}
