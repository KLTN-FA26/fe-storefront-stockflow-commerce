import { useId } from "react";

import { cn } from "@/lib/cn";

import type { LayoutEntry, MethodProcess } from "@/content/pages/print-methods";
import type { ReactNode } from "react";

/**
 * Line drawings of the print page, in the text's own colour with the ink in one of the print inks. They are
 * decoration beside words that say the same, so they are hidden from a screen reader.
 */

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;

const INK = "var(--ink-mark)";

function Roller({ x, y, r, inked = false }: { x: number; y: number; r: number; inked?: boolean }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} {...line} />
      {inked ? <circle cx={x} cy={y} r={r - 3} fill="none" stroke={INK} strokeWidth={4} /> : null}
      <circle cx={x} cy={y} r={2} fill="currentColor" />
    </>
  );
}

/** Ink pressed through a mesh onto the cup lying under it. */
const screen = (
  <>
    <path d="M18 40H182" strokeDasharray="3 4" {...line} />
    <path d="M14 30V44H22M186 30V44H178" {...line} />
    <path d="M88 8L104 8L98 38L90 38Z" {...line} />
    <path d="M98 38Q106 24 124 34L126 38Z" fill={INK} />
    <path d="M56 58L150 52L150 94L56 88Z" {...line} />
    <path d="M150 50V96" {...line} strokeWidth={4} />
    <path d="M78 57L122 54" stroke={INK} strokeWidth={5} />
  </>
);

/** Two plates ink one rubber drum, the drum prints the formed cup. */
const dryOffset = (
  <>
    <Roller x={48} y={26} r={16} inked />
    <Roller x={48} y={76} r={16} inked />
    <Roller x={92} y={51} r={30} inked />
    <path d="M124 34L184 26V78L124 70Z" {...line} />
    <path d="M184 24V80" {...line} strokeWidth={4} />
    <path d="M125 38V66" stroke={INK} strokeWidth={5} />
  </>
);

/** Plate, rubber blanket, then a flat sheet. */
const offset = (
  <>
    <Roller x={100} y={20} r={16} inked />
    <Roller x={100} y={55} r={18} inked />
    <path d="M10 76H190" {...line} strokeWidth={3} />
    <path d="M100 72H186" stroke={INK} strokeWidth={4} />
    <Roller x={100} y={89} r={10} />
  </>
);

/** A soft raised plate on each drum prints the running web, one colour after another. */
const flexo = (
  <>
    {[42, 100, 158].map((x) => (
      <g key={x}>
        <Roller x={x} y={18} r={9} />
        <circle cx={x} cy={48} r={17} {...line} />
        <circle
          cx={x}
          cy={48}
          r={20}
          fill="none"
          stroke={INK}
          strokeWidth={5}
          strokeDasharray="13 9"
        />
        <Roller x={x} y={88} r={9} />
      </g>
    ))}
    <path d="M10 74H190" {...line} strokeWidth={3} />
  </>
);

const METHOD: Readonly<Record<MethodProcess, ReactNode>> = {
  SCREEN: screen,
  DRY_OFFSET: dryOffset,
  OFFSET: offset,
  FLEXO: flexo,
};

export function MethodDiagram({ code, className }: { code: MethodProcess; className?: string }) {
  return (
    <svg viewBox="0 0 200 104" aria-hidden="true" className={className}>
      {METHOD[code]}
    </svg>
  );
}

/** The wall of a paper cup laid flat, with where the artwork goes. */
const FAN = "M12 42Q120 -8 228 42L200 126Q120 92 40 126Z";

const LAYOUT: Readonly<Record<LayoutEntry["code"], ReactNode>> = {
  ONE_SIDE: <path d="M92 32Q120 27 148 32L143 90Q120 86 97 90Z" fill={INK} />,
  TWO_SIDES: (
    <>
      <path d="M46 43Q70 33 94 29L99 88Q79 91 63 97Z" fill={INK} />
      <path d="M194 43Q170 33 146 29L141 88Q161 91 177 97Z" fill={INK} />
    </>
  ),
  FULL_WRAP: <path d="M20 47Q120 2 220 47L196 117Q120 85 44 117Z" fill={INK} />,
};

export function LayoutDiagram({
  code,
  className,
}: {
  code: LayoutEntry["code"];
  className?: string;
}) {
  const run = useId();
  return (
    <svg viewBox="0 0 240 132" aria-hidden="true" className={cn("m-scene", className)}>
      {/* The ink runs along the sheet the way the press does, inside the shape the artwork has. */}
      <mask id={run} maskUnits="userSpaceOnUse" x="0" y="0" width="240" height="132">
        <path
          d="M-10 118Q120 28 250 118"
          pathLength={1}
          fill="none"
          stroke="white"
          strokeWidth={150}
          strokeDasharray={1}
          className="m-draw"
        />
      </mask>
      <g mask={`url(#${run})`}>{LAYOUT[code]}</g>
      <path d={FAN} {...line} />
    </svg>
  );
}
