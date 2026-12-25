"use client";

import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { CUP_FACE } from "../../cup-print/fonts";
import { DEFAULT_NAME } from "../../home/cup-demo-artwork";
import { useTriedPrint } from "../../home/tried-print";
import { useCupName } from "../cup-name";

/**
 * The visitor's name at the foot of a print that lies flat, in a drawing: `x` is the middle of the front and `y` what the
 * last line stands on. It is never seen in a stand-in face, so it comes once its own is loaded.
 */
export function PrintedName({ x, y, mm }: { x: number; y: number; mm: number }) {
  const set = useCupName();
  const size = (set?.size ?? 0) * mm;
  const spacing = (set?.face.spacing ?? 0) * size;
  return (
    <g
      textAnchor="middle"
      className={cn("transition-opacity duration-300", !set && "opacity-0")}
      style={{ fontFamily: CUP_FACE, fontWeight: 650, fontSize: size, letterSpacing: spacing }}
    >
      {set?.lines.map((line) => (
        // The space after the last letter counts as part of the line: without it the name stands in the middle.
        <text key={line.y} x={x + spacing / 2} y={y - (set.tall - line.y) * mm}>
          {line.text}
        </text>
      ))}
    </g>
  );
}

/** How wide a letter of the text face is on average, as a share of its size: enough for a name in capitals. */
const LETTER = 0.62;

/**
 * The name as it was typed, for papers and labels; `sample` stands there until there is one. Where a line has only so
 * much room, a long name is set smaller.
 */
export function TypedName({
  sample = DEFAULT_NAME,
  fit,
}: {
  sample?: string;
  fit?: { size: number; wide: number };
}) {
  const hydrated = useHydrated();
  const typed = useTriedPrint().name.trim();
  const shown = typed && typed !== DEFAULT_NAME ? typed : sample;
  return (
    <tspan
      fontSize={fit && Math.min(fit.size, fit.wide / (LETTER * shown.length))}
      className={cn(!hydrated && "[[data-tried=own]_&]:invisible")}
    >
      {shown}
    </tspan>
  );
}
