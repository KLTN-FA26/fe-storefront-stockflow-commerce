import { cn } from "@/lib/cn";

import type { CSSProperties, ReactNode } from "react";

/** A torn edge: small teeth of uneven depth, the same on every render. */
const TORN = `polygon(${Array.from({ length: 41 }, (_, index) => {
  const depth = 0.35 + 0.35 * Math.sin(index * 2.4) + 0.3 * Math.sin(index * 5.3 + 1);
  return `${(index * 2.5).toFixed(1)}% ${Math.max(0, depth).toFixed(2)}%`;
}).join(", ")}, 100% 100%, 0 100%)`;

/**
 * A leaf of the calendar, `index` of `count` from the left, the last one straight and on top. It is let go when it is
 * first drawn, one after another, and lies flat; pointed at, one of those before is lifted on its binding.
 */
export function Leaf({
  index,
  count,
  children,
}: {
  index: number;
  count: number;
  children: ReactNode;
}) {
  const last = index === count - 1;
  const from = { "--m-wait": `${150 + index * 90}ms`, "--m-lift": last ? "30deg" : "20deg" };
  return (
    <div
      className="group/leaf absolute top-0 w-[calc(23*var(--u))] origin-bottom perspective-[calc(70*var(--u))] perspective-origin-top"
      style={{
        left: `calc((100% - 23 * var(--u)) * ${index / (count - 1)})`,
        rotate: `${((index - count + 1) * 0.9).toFixed(1)}deg`,
        ...(from as CSSProperties),
      }}
    >
      <div
        className={cn(
          "m-leaf relative h-[calc(31*var(--u))] origin-top",
          !last &&
            "transition-transform duration-500 ease-out group-hover/leaf:[transform:rotateX(9deg)]",
        )}
      >
        {/* The shadow is a plain rectangle's: under a torn edge nobody sees the difference, and a filter costs. */}
        <span aria-hidden="true" className="absolute inset-0 top-[1.5%] shadow-[var(--sh-leaf)]" />
        <div
          className={cn(
            "text-stock-ink absolute inset-0",
            last ? "bg-stock-white" : "bg-stock-paper",
          )}
          style={{ clipPath: TORN }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
