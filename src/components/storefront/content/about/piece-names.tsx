"use client";

import { type ReactNode } from "react";

import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { CUP_FACE } from "../../cup-print/fonts";
import { inkCalled, INKS, SEASONAL } from "../../home/cup-demo-artwork";
import { useShownInk } from "../../home/page-ink";
import { useCupName } from "../cup-name";

/** Half the arc a name is set along, in radians: more than the longest takes. */
const REACH = 0.16;

/**
 * The visitor's name at the foot of either front, for every piece of the sheet: `children` are the pieces, each a
 * `<use href="#piece-name">`. It is never seen in a stand-in face, so it comes once its own is loaded.
 */
export function PieceNames({
  turns,
  radius,
  centre,
  mm,
  children,
}: {
  /** How far each front is turned from the piece's middle line, and the circle the last line stands on. */
  turns: readonly number[];
  radius: number;
  centre: number;
  mm: number;
  children: ReactNode;
}) {
  const set = useCupName();
  const size = (set?.size ?? 0) * mm;
  const spacing = (set?.face.spacing ?? 0) * size;
  const lines = set
    ? turns.flatMap((turn, front) =>
        set.lines.map((line, index) => {
          const circle = radius + (set.tall - line.y) * mm;
          const at = (angle: number) =>
            `${(circle * Math.sin(angle)).toFixed(1)} ${(centre - circle * Math.cos(angle)).toFixed(1)}`;
          return {
            id: `piece-name-${front}-${index}`,
            text: line.text,
            path: `M${at(turn - REACH)}A${circle.toFixed(1)} ${circle.toFixed(1)} 0 0 1 ${at(turn + REACH)}`,
            // The space after the last letter counts as part of the line: without it the name stands in the middle.
            middle: (circle * REACH + spacing / 2).toFixed(1),
          };
        }),
      )
    : [];
  return (
    <>
      <defs>
        {lines.map(({ id, path }) => (
          <path key={id} id={id} d={path} />
        ))}
        <g
          id="piece-name"
          textAnchor="middle"
          style={{ fontFamily: CUP_FACE, fontWeight: 650, fontSize: size, letterSpacing: spacing }}
        >
          {lines.map(({ id, text, middle }) => (
            <text key={id}>
              <textPath href={`#${id}`} startOffset={middle}>
                {text}
              </textPath>
            </text>
          ))}
        </g>
      </defs>
      <g className={cn("transition-opacity duration-300", !set && "opacity-0")}>{children}</g>
    </>
  );
}

/** What stands over the hills: a star with the season's inks, a low sun with those of every day, as on the cup. */
export function PieceLight({ star, sun }: { star?: ReactNode; sun: ReactNode }) {
  const hydrated = useHydrated();
  const season = INKS.indexOf(inkCalled(useShownInk())) < SEASONAL;
  return (
    // The server draws the first ink's; whoever picked another waits for the script.
    <g className={cn(!hydrated && "[[data-tried=own]_&]:invisible")}>{season ? star : sun}</g>
  );
}
