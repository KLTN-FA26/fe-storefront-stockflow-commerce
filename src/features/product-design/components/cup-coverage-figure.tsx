"use client";

import { useId } from "react";

import { cn } from "@/lib/cn";

import type { CupView } from "../cup-view";

const LINE = { vectorEffect: "non-scaling-stroke" as const };

/**
 * The cup seen from a little above with what a print choice prints wrapped round its wall in halftone dots, the way
 * ink sits on a printed cup (SF-2 launcher). Drawn from the cup's own numbers, so an 8 oz cup and a 16 oz cup differ.
 * `label` says the same in words for a screen reader.
 */
export function CupCoverageFigure({
  view,
  label,
  active,
  className,
}: {
  view: CupView;
  label: string;
  /** The card is chosen: the ink is drawn denser. */
  active: boolean;
  className?: string;
}) {
  const id = useId();
  const dots = `${id}-dots`;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={view.box.join(" ")}
      preserveAspectRatio="xMidYMid meet"
      className={cn("h-full w-full", className)}
    >
      <defs>
        <pattern
          id={dots}
          width="2.4"
          height="2.4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(15)"
        >
          <circle cx="1.2" cy="1.2" r={active ? 0.72 : 0.55} className="fill-accent" />
        </pattern>
      </defs>
      <path d={view.shadow} className="fill-ink-primary/[0.06]" />
      <path
        d={view.body}
        className="fill-bg-surface stroke-border-strong"
        strokeWidth="1.2"
        {...LINE}
      />
      {view.printed.map((d) => (
        <g key={d}>
          <path d={d} className={active ? "fill-accent/20" : "fill-accent/10"} />
          <path d={d} fill={`url(#${dots})`} />
          <path d={d} className="stroke-accent fill-none" strokeWidth="1.25" {...LINE} />
        </g>
      ))}
      {view.shade ? <path d={view.shade} className="fill-ink-primary/[0.05]" /> : null}
      {view.bandEdges.map((d) => (
        <path
          key={d}
          d={d}
          className="stroke-ink-tertiary fill-none"
          strokeWidth="1"
          strokeDasharray="3 3"
          {...LINE}
        />
      ))}
      <path
        d={view.opening}
        className="fill-bg-muted stroke-border-strong"
        strokeWidth="1.2"
        {...LINE}
      />
      <path d={view.rim} className="stroke-border-strong fill-none" strokeWidth="2.2" {...LINE} />
    </svg>
  );
}
