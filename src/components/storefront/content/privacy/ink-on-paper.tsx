import { type Ref } from "react";

import { inkCalled } from "@/components/storefront/home/cup-demo-artwork";
import { cn } from "@/lib/cn";

import css from "./letter.module.css";

/** An ink called by its name and in its own colour, on a slip of the strip's paper; a black bar when it is erased. */
export function InkOnPaper({
  ref,
  ink,
  bar,
}: {
  ref: Ref<HTMLSpanElement>;
  /** Empty once it is nowhere. */
  ink: string;
  /** How wide the word was, in pixels. */
  bar: number | undefined;
}) {
  return (
    <span
      ref={ref}
      data-covered={bar === undefined ? undefined : ""}
      className={cn(css.ink)}
      style={{ color: ink ? inkCalled(ink).colour : undefined, width: bar }}
    >
      {ink || <span className="sr-only">đã xóa</span>}
    </span>
  );
}
