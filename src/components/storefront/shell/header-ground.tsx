"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import { deskToneAt } from "@/constants/desk-pages";
import { sitePageAt, TURNED_PAGES } from "@/constants/site-pages";
import { isTone, onTone, type Tone } from "@/constants/tones";
import { usePagePath } from "@/hooks/use-page-path";

import css from "./first-paint.module.css";

/** The screens with a colour of their own: one that names it, a page's opening, a band of the page's ground. */
const COLOURED = "main :is([data-head], [data-ground] > header, [data-band])";

/** The colour a page opens on, known before anything of it is measured; none in the design tool. */
const toneAt = (pathname: string | null): Tone | null =>
  pathname === "/" ? "film" : (sitePageAt(pathname)?.tone ?? deskToneAt(pathname));

function toneOf(screen: HTMLElement, opening: Tone): Tone {
  if (isTone(screen.dataset.head)) return screen.dataset.head;
  const ground = screen.closest<HTMLElement>("[data-ground]")?.dataset.ground;
  return screen.hasAttribute("data-band") && isTone(ground) ? ground : opening;
}

/**
 * The site's header. It has no colour of its own: it stands in that of the screen right under it, so a page reaches the
 * top edge of the window, and over plain paper it is the page's paper. Solid on purpose: with any see-through the words
 * and pictures of the page ghost behind the menu as they scroll. The design tool keeps the neutral surface.
 */
export function HeaderGround({
  opening: given,
  children,
}: {
  /** The colour the page opens on, where its address does not say it. */
  opening?: Tone | undefined;
  children: ReactNode;
}) {
  const pathname = usePagePath();
  const opening = given ?? toneAt(pathname);
  const header = useRef<HTMLElement>(null);
  const [under, setUnder] = useState<{
    page: string | null;
    tone: Tone | null;
    ground: string | undefined;
  } | null>(null);

  useEffect(() => {
    if (!opening) return;
    const here = new Set<Element>();
    let screens: HTMLElement[] = [];
    let line: IntersectionObserver | undefined;
    const watch = () => {
      line?.disconnect();
      here.clear();
      screens = Array.from(document.querySelectorAll<HTMLElement>(COLOURED));
      if (screens.length === 0) {
        setUnder(null);
        return;
      }
      const ground = document.querySelector<HTMLElement>("main [data-ground]")?.dataset.ground;
      const height = header.current?.offsetHeight ?? 0;
      // A page turned by the screen comes to rest with the next one at the header: its colour comes a little before.
      const ahead = TURNED_PAGES.includes(pathname) ? window.innerHeight * 0.14 : 0;
      const at = Math.round(height + ahead);
      line = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries) {
            if (isIntersecting) here.add(target);
            else here.delete(target);
          }
          const screen = screens.findLast((one) => here.has(one));
          setUnder({ page: pathname, tone: screen ? toneOf(screen, opening) : null, ground });
        },
        // A pixel under the header: a screen whose foot has come to rest on the header's edge still touches that line.
        { rootMargin: `${-(at + 1)}px 0px ${at + 2 - window.innerHeight}px 0px` },
      );
      for (const screen of screens) line.observe(screen);
    };
    watch();
    // After a press inside the site the outline of the next page stands here first, with a cover of its own; the page's
    // cover takes its place later, at the same address.
    const change = new MutationObserver(() => {
      const now = document.querySelectorAll<HTMLElement>(COLOURED);
      if (now.length !== screens.length || screens.some((one, index) => one !== now[index]))
        watch();
    });
    change.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", watch);
    return () => {
      line?.disconnect();
      change.disconnect();
      window.removeEventListener("resize", watch);
    };
  }, [pathname, opening]);

  const known = under?.page === pathname ? under : null;
  const tone = known ? known.tone : opening;
  return (
    <header
      ref={header}
      data-ground={tone ? undefined : known?.ground}
      {...(tone ? onTone(tone) : null)}
      className="site-header bg-bg-surface text-ink-primary sticky top-0 z-40 h-(--header-h)"
    >
      <i aria-hidden="true" className={css.slant} />
      {children}
    </header>
  );
}
