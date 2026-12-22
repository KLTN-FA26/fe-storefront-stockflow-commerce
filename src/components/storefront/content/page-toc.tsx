"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { namedBy } from "../screen-stops";

import { Unbroken } from "./unbroken";

export interface TocItem {
  id: string;
  title: string;
}

/** How far under the sticky header a section's top may lie and still be the one being read. */
const READING_LINE = 24;

/**
 * The section being read: the last one whose top has passed under the header; at the foot of the page the last one of
 * all, since a short last section can never reach the top. `tops` are the sections' distances from the header, in order.
 */
export function sectionBeingRead(tops: readonly number[], atFoot: boolean): number {
  if (atFoot) return tops.length - 1;
  let index = 0;
  tops.forEach((top, at) => {
    if (top <= READING_LINE) index = at;
  });
  return index;
}

/**
 * The contents stand still while the page's grounds pass under them. Each entry takes the colours of what it lies on at
 * the moment, by itself: a ground's edge may well run between two of them.
 */
function takeGrounds(parts: Iterable<HTMLElement>) {
  const grounds = Array.from(document.querySelectorAll("[data-band]"), (band) =>
    band.getBoundingClientRect(),
  );
  for (const part of parts) {
    const { top, bottom } = part.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    const over = grounds.some((ground) => ground.top <= middle && middle < ground.bottom);
    if (over) part.dataset.over = "band";
    else delete part.dataset.over;
  }
}

/** The sticky table of contents of a reading page; it marks the section being read. */
export function PageToc({
  items,
  label = "Trên trang này",
}: {
  items: readonly TocItem[];
  label?: string;
}) {
  const [current, setCurrent] = useState<string | null>(items[0]?.id ?? null);
  /** The entry just chosen: it stays marked until the page is scrolled by hand, wherever its section could land. */
  const chosen = useRef<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const marker = useRef<HTMLSpanElement>(null);

  // One mark that travels to the section being read, rather than one per entry switched on and off.
  useLayoutEffect(() => {
    const entry = list.current?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!entry || !marker.current) return;
    marker.current.style.translate = `0 ${entry.offsetTop}px`;
    marker.current.style.height = `${entry.offsetHeight}px`;
  }, [current]);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      takeGrounds(nav.current?.querySelectorAll<HTMLElement>("[data-part]") ?? []);
      if (chosen.current) return setCurrent(chosen.current);
      const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      const tops = items.map(
        ({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) - header,
      );
      const page = document.documentElement;
      const atFoot =
        window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 2;
      setCurrent(items[sectionBeingRead(tops, atFoot)]?.id ?? null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    const byHand = () => {
      chosen.current = null;
    };
    const byHash = () => {
      const id = namedBy(window.location.hash)?.id;
      chosen.current = items.find((item) => item.id === id)?.id ?? null;
      onScroll();
    };
    byHash();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("hashchange", byHash);
    for (const type of ["wheel", "touchmove", "keydown", "pointerdown"] as const) {
      window.addEventListener(type, byHand, { passive: true });
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", byHash);
      for (const type of ["wheel", "touchmove", "keydown", "pointerdown"] as const) {
        window.removeEventListener(type, byHand);
      }
    };
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav ref={nav} aria-label={label} className="sticky top-[calc(var(--header-h)+1.5rem)]">
      <p data-part="" className="text-ink-primary text-note mb-3 font-semibold">
        {label}
      </p>
      <ol ref={list} className="relative">
        <span
          ref={marker}
          data-part=""
          aria-hidden="true"
          className="bg-ink-primary absolute top-0 -left-px w-[3px] transition-[translate,height] duration-300 ease-out"
        />
        {items.map((item) => {
          const active = item.id === current;
          return (
            <li key={item.id} data-part="" className="border-border-strong border-l">
              <a
                href={`#${item.id}`}
                aria-current={active ? "location" : undefined}
                onClick={() => {
                  chosen.current = item.id;
                  setCurrent(item.id);
                }}
                className={cn(
                  "text-note block py-1.5 pl-4 transition-[padding] duration-200 active:opacity-75",
                  "focus-visible:ring-accent focus-visible:ring-2 focus-visible:outline-none",
                  active
                    ? "text-ink-primary font-medium"
                    : "text-ink-secondary hover:text-ink-primary hover:pl-5",
                )}
              >
                <Unbroken text={item.title} />
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
