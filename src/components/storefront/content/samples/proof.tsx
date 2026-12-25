"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode } from "react";

import { PRINT_SAMPLES } from "@/content/pages/print-samples";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { type CupInk } from "../../cup-print";
import { NAME_WIDE } from "../../cup-print/artwork";
import { CUP_FACE } from "../../cup-print/fonts";
import { INKS as CUP_INKS, SEASONAL } from "../../home/cup-demo-artwork";
import { useCupName } from "../cup-name";
import { LIGHTS } from "../design/lights";
import { INKS, LIGHT_AT, MARKS, MM, NAME_AT, SHEET, STRIP } from "./print";
import css from "./trial.module.css";

const { sheet: WORDS } = PRINT_SAMPLES.trial;

/** One pass of the press: everything of one ink. `wait` prints it before one's eyes, after so many milliseconds. */
function Pass({ ink, wait, children }: { ink: string; wait?: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${SHEET.wide} ${SHEET.high}`}
      fill={ink}
      className={cn("absolute inset-0 size-full", css.ink, wait !== undefined && "m-ink-down")}
      style={wait === undefined ? undefined : ({ "--m-wait": `${wait}ms` } as CSSProperties)}
    >
      {children}
    </svg>
  );
}

function Name() {
  const set = useCupName(NAME_WIDE);
  const spacing = (set?.face.spacing ?? 0) * (set?.size ?? 0) * MM;
  const [middle, foot] = NAME_AT;
  return (
    <g
      textAnchor="middle"
      className={cn("transition-opacity duration-300", !set && "opacity-0")}
      style={{
        fontFamily: CUP_FACE,
        fontWeight: 650,
        fontSize: (set?.size ?? 0) * MM,
        letterSpacing: spacing,
      }}
    >
      {set?.lines.map(({ text, y }) => (
        // The space after the last letter counts as part of the line: without it the name stands in the middle.
        <text key={y} x={middle + spacing / 2} y={foot - (set.tall - y) * MM}>
          {text}
        </text>
      ))}
    </g>
  );
}

/**
 * A proof off the press in the visitor's print, with its marks, its strip of tones and the line for the customer's
 * answer. The first one is there with the page, in the ink the page wears. The second is bare paper between its crop
 * marks until it is asked for; it is then printed before one's eyes, in an ink of its own.
 */
export function Proof({
  round,
  ink,
  again = false,
  printed = true,
  answer,
  given,
}: {
  round: number;
  ink: CupInk;
  again?: boolean;
  printed?: boolean;
  answer: "approved" | "reprint";
  given: boolean;
}) {
  const wearing = !useHydrated() && "[[data-tried=own]_&]:invisible";
  const kind = CUP_INKS.indexOf(ink) < SEASONAL ? "star" : "sun";
  const light = (
    <path
      d={LIGHTS[kind].path}
      transform={`translate(${LIGHT_AT[kind].join(" ")}) scale(${MM.toFixed(3)})`}
      fill={kind === "star" ? "var(--stock-white)" : undefined}
      className={cn(wearing)}
    />
  );
  const own = { "--tried-ink": ink.colour, "--tried-second": ink.second } as CSSProperties;
  return (
    <div
      data-sheet=""
      data-bare={!printed || undefined}
      data-given={given || undefined}
      className={css.sheet}
      style={again ? own : undefined}
    >
      <Pass ink="var(--tried-ink)" {...(again && printed && { wait: 150 })}>
        <path d={INKS.first} />
        {kind === "star" && light}
        <Name />
        {STRIP[0]?.map((patch) => (
          <rect key={patch.x} {...patch} />
        ))}
      </Pass>
      <Pass ink="var(--tried-second)" {...(again && printed && { wait: 850 })}>
        <path d={INKS.second} />
        {kind === "sun" && light}
        {STRIP[1]?.map((patch) => (
          <rect key={patch.x} {...patch} />
        ))}
      </Pass>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${SHEET.wide} ${SHEET.high}`}
        className="absolute inset-0 size-full"
      >
        <path d={MARKS} fill="none" stroke="var(--stock-ink)" strokeWidth="0.5" />
      </svg>

      <p className={css.head}>
        <span>{WORDS.round(round)}</span>
        <span className={cn(wearing)}>{printed ? WORDS.ink(ink.name) : WORDS.bare}</span>
      </p>
      <div className={cn(css.answer, css.ink)}>
        <p className={css.asks}>
          <span>{WORDS.asks}</span>
          {answer === "reprint" && <span className={css.given}>{WORDS.note}</span>}
        </p>
        <p className={cn("heading-page", css.word, css.given)} data-answer={answer}>
          {WORDS[answer]}
        </p>
      </div>
      <Image src="/print/proof-shade.webp" alt="" fill loading="eager" sizes="30vw" />
    </div>
  );
}
