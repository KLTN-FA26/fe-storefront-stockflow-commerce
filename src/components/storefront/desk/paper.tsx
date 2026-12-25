import { cn } from "@/lib/cn";

import { GoodsPicture } from "./goods-picture";

import type { ReactNode } from "react";

/** The head of one of an order's papers: what it is, its number in small print, where it stands. */
export function PaperHead({
  id,
  title,
  number,
  state,
}: {
  id: string;
  title: ReactNode;
  number?: ReactNode;
  state?: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 id={id} className="text-section min-w-0 font-semibold">
          {title}
        </h2>
        {state}
      </div>
      {number ? <p className="text-note text-ink-secondary tabular-nums">{number}</p> : null}
    </div>
  );
}

export interface Fact {
  name: string;
  value: ReactNode;
  note?: ReactNode;
  /** It asks for the reader's attention now: overdue, refused. */
  alert?: boolean | undefined;
}

/** The figures of a paper side by side, each under its own name: a value never stands a page's width from its label. */
export function Facts({
  facts,
  label,
  size = "lg",
  className,
}: {
  facts: readonly (Fact | null)[];
  label?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const shown = facts.filter((fact) => fact !== null);
  if (shown.length === 0) return null;
  return (
    <dl aria-label={label} className={cn("flex flex-wrap gap-x-12 gap-y-5", className)}>
      {shown.map(({ name, value, note, alert }) => (
        <div key={name} className="max-w-[24em] min-w-0">
          <dt className="text-note text-ink-secondary">{name}</dt>
          <dd
            className={cn(
              "font-semibold tabular-nums",
              size === "lg" ? "text-sub" : "text-support",
              alert && "text-danger-ink",
            )}
          >
            {value}
          </dd>
          {note ? <dd className="text-note text-ink-secondary text-pretty">{note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

const PICTURE = {
  sm: { box: "h-12", columns: "grid-cols-[3rem_minmax(0,1fr)] gap-x-3", sizes: "48px" },
  md: { box: "h-16", columns: "grid-cols-[4rem_minmax(0,1fr)] gap-x-4", sizes: "64px" },
  lg: { box: "h-24", columns: "grid-cols-[6rem_minmax(0,1fr)] gap-x-5", sizes: "96px" },
} as const;

/** One line of goods on a paper: its picture on the ground of its kind, its name, and what is said of it there. */
export function GoodsLine({
  said,
  src,
  name,
  size = "md",
  className,
  children,
}: {
  said: readonly (string | null | undefined)[];
  src?: string | null | undefined;
  name: ReactNode;
  size?: keyof typeof PICTURE;
  className?: string;
  children?: ReactNode;
}) {
  const { box, columns, sizes } = PICTURE[size];
  return (
    <div className={cn("grid items-start", columns, className)}>
      <GoodsPicture
        said={said}
        src={src}
        sizes={sizes}
        className={cn(box, "rounded-[var(--r-sm)]")}
      />
      <div className={cn("min-w-0", size === "sm" ? "text-note self-center" : "text-note")}>
        <p className={cn("font-semibold break-words", size === "lg" && "text-support")}>{name}</p>
        {children}
      </div>
    </div>
  );
}
