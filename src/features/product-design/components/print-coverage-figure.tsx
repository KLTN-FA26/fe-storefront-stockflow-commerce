"use client";

import { useId } from "react";

import { cn } from "@/lib/cn";

import type { ProductKind } from "../engine/template/schema";
import { type CoverageFace, layoutFaces } from "../print-coverage";

/**
 * The product unrolled flat, with what a print choice prints filled in (SF-2 launcher): a cup's wall as its fan, a
 * bag's faces side by side, a box's round its lid. The wall is quiet, the print area outlined, the printed part in the
 * accent tint, a seam a wrap keeps clear hatched. Decorative to a screen reader: the card says the same in words
 * (`label`).
 */
export function PrintCoverageFigure({
  faces,
  kind,
  label,
  active,
  className,
}: {
  faces: readonly CoverageFace[];
  kind: ProductKind;
  label: string;
  /** The card is chosen: the printed part is drawn stronger. */
  active: boolean;
  className?: string;
}) {
  const hatch = useId();
  if (faces.length === 0) return null;
  const { placed, width, height } = layoutFaces(faces, kind);
  const pad = height * 0.04;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
      preserveAspectRatio="xMidYMid meet"
      className={cn("h-full w-full", className)}
    >
      <defs>
        <pattern
          id={hatch}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="4" className="stroke-ink-tertiary" strokeWidth="1.2" />
        </pattern>
      </defs>
      {placed.map(({ face, transform }) => (
        <g key={face.code} transform={transform}>
          <path
            d={face.product}
            className="fill-bg-surface stroke-border-strong"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={face.area}
            className="stroke-border-strong fill-none"
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
          {face.printed.map((d) => (
            <path
              key={d}
              d={d}
              className={cn(
                "stroke-accent transition-[fill-opacity] motion-reduce:transition-none",
                active ? "fill-accent/30" : "fill-accent/15",
              )}
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {face.seams.map((d) => (
            <path
              key={d}
              d={d}
              fill={`url(#${hatch})`}
              className="stroke-ink-tertiary"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
