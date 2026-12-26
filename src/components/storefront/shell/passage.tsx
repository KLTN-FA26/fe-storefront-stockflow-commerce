"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

import { usePagePath } from "@/hooks/use-page-path";

const CLEAR = "rgba(0, 0, 0, 0)";
const GROW = { duration: 400, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "both" } as const;
const PASS = { duration: 420, easing: "ease-out" } as const;
/** A page that has not come by then is waited for on the page itself, not behind a field of colour. */
const LATEST = 4000;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isPlain = (event: MouseEvent) =>
  !event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;

/** The colour of the page last left. The home page and the others have a shell each, so it is kept outside of both. */
let left: string | null = null;

/**
 * The way from one public page to the next. A leaf of the header's menus and the end of a page show the next page's
 * colour (`data-passage`, on the link or on the field around it): pressed, it grows until it fills the window, and the
 * page opens on it. By any other link the
 * new page stands there at once and its ground comes over from the colour of the page just left, instead of being cut to.
 */
export function Passage() {
  const pathname = usePagePath();
  const router = useRouter();
  const field = useRef<HTMLDivElement>(null);
  const lift = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const opening = document.querySelector<HTMLElement>("main [data-ground] > header");
    const now = opening ? getComputedStyle(opening).backgroundColor : null;
    const before = left;
    left = now;
    if (lift.current) return lift.current();
    if (!opening || !before || !now || before === now || [before, now].includes(CLEAR)) return;
    if (still()) return;
    const passing = opening.animate([{ backgroundColor: before }, { backgroundColor: now }], PASS);
    return () => passing.cancel();
  }, [pathname]);

  useEffect(() => {
    const sheet = field.current;
    if (!sheet) return;
    let latest: ReturnType<typeof setTimeout> | undefined;
    const press = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[data-passage]");
      if (!link || !isPlain(event) || lift.current || still()) return;
      if (link.pathname === window.location.pathname) return;
      // The router's own link sees it handled; whatever else hears the press still does.
      event.preventDefault();
      const field = link.closest<HTMLElement>("[data-passage-field]") ?? link;
      const from = field.getBoundingClientRect();
      sheet.style.background = getComputedStyle(field).backgroundColor;
      sheet.hidden = false;
      const { top, width, height } = sheet.getBoundingClientRect();
      const place = `translate(${from.left}px, ${from.top - top}px) scale(${from.width / width}, ${from.height / height})`;
      const grown = sheet.animate([{ transform: place }, { transform: "none" }], GROW);
      lift.current = () => {
        lift.current = null;
        clearTimeout(latest);
        const gone = sheet.animate([{ opacity: 1 }, { opacity: 0 }], PASS);
        gone.onfinish = () => {
          sheet.hidden = true;
          grown.cancel();
        };
      };
      const { pathname: page, search, hash } = link;
      grown.onfinish = () => router.push(page + search + hash);
      latest = setTimeout(() => lift.current?.(), LATEST);
    };
    document.addEventListener("click", press, { capture: true });
    return () => {
      document.removeEventListener("click", press, { capture: true });
      clearTimeout(latest);
    };
  }, [router]);

  return (
    <div
      ref={field}
      hidden
      aria-hidden="true"
      className="fixed inset-x-0 top-[var(--header-h)] bottom-0 z-30 origin-top-left"
    />
  );
}
