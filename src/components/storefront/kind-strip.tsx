"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { GoodsPicture } from "./desk/goods-picture";
import { deskColumn } from "./desk/desk-page";
import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

/** One kind in the strip, a link or a button around a `KindFace`. */
export const kindTile = cn(
  "group w-28 shrink-0 cursor-pointer rounded-[var(--r-md)] text-left lg:w-auto lg:min-w-28 lg:flex-1",
);

const FACE = cn(
  "outline-ink-primary h-24 rounded-[var(--r-md)] outline-offset-2 lg:h-28",
  "group-hover:outline-1 group-aria-pressed:outline-2",
);

/** The product as the category it is: its picture and its name. Without a picture of one thing, how many there are. */
export function KindFace({
  name,
  count,
  all = false,
}: {
  name: string;
  count?: number;
  all?: boolean;
}) {
  return (
    <>
      {all ? (
        <span
          aria-hidden="true"
          className={cn(
            "bg-bg-muted text-section flex items-center justify-center font-semibold",
            FACE,
          )}
        >
          {count}
        </span>
      ) : (
        <GoodsPicture
          said={[name]}
          sizes="(min-width: 64rem) 10rem, 7rem"
          eager
          className={cn("w-full", FACE)}
        />
      )}
      <span className="text-note mt-2.5 block leading-snug font-semibold">
        {name}
        {all || count === undefined ? null : (
          <span className="text-ink-secondary font-normal tabular-nums"> {count}</span>
        )}
      </span>
    </>
  );
}

const arrow =
  "bg-stock-white text-stock-ink hover:bg-stock-paper absolute top-9 z-10 hidden size-11 cursor-pointer place-items-center rounded-full shadow-[var(--sh-md)] transition-colors sm:grid";

/**
 * The kinds of goods by their pictures, over what is on sale of them. They share the column's width as long as they fit;
 * with more of them the line is pushed along, by hand or by the arrow at the end where it goes on.
 */
export function KindStrip({ children }: { children: ReactNode }) {
  const line = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ before: false, after: false });
  const look = () => {
    const it = line.current;
    if (!it) return;
    const before = it.scrollLeft > 1;
    const after = it.scrollLeft + it.clientWidth < it.scrollWidth - 1;
    setMore((was) => (was.before === before && was.after === after ? was : { before, after }));
  };
  useEffect(() => {
    const it = line.current;
    if (!it?.firstElementChild) return;
    const watch = new ResizeObserver(look);
    watch.observe(it);
    // As wide as all its tiles: it changes when there are more of them.
    watch.observe(it.firstElementChild);
    return () => watch.disconnect();
  }, []);
  const push = (way: 1 | -1) =>
    line.current?.scrollBy({
      left: way * line.current.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });

  return (
    <div className={deskColumn}>
      <div className="relative">
        {more.before ? (
          <button
            type="button"
            aria-label="Loại sản phẩm trước"
            onClick={() => push(-1)}
            className={cn(arrow, "-left-3")}
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
        ) : null}
        {/* Room round the tiles for the line of the picked one. */}
        <div
          ref={line}
          onScroll={look}
          className="no-scrollbar -mx-1 scroll-px-1 overflow-x-auto px-1 py-1"
        >
          <div className="flex w-max min-w-full gap-x-3 lg:gap-x-4">{children}</div>
        </div>
        {more.after ? (
          <button
            type="button"
            aria-label="Loại sản phẩm tiếp theo"
            onClick={() => push(1)}
            className={cn(arrow, "-right-3")}
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
