"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";

import css from "./methods.module.css";
import { SEEN } from "./ink";
import { MARK, markImage } from "./print-mark";

import type { MethodProcess } from "@/content/pages/print-methods";
import type { PointerEvent } from "react";

/** Goes on with the work whenever the browser has nothing better to do, a few milliseconds at a time. */
function inIdle(work: Iterator<void>): () => void {
  let id = 0;
  const go = (deadline: IdleDeadline) => {
    do {
      if (work.next().done) return;
    } while (deadline.timeRemaining() > 3);
    id = requestIdleCallback(go);
  };
  id = requestIdleCallback(go);
  return () => cancelIdleCallback(id);
}

/** How long a window that is being pulled has to rest before it is drawn for again, in milliseconds. */
const RESTS = 200;

/**
 * Shows the first inks of a skin alone: every canvas that has at least as many lies over the finished one, the fewest
 * on top. The discs of the inks that are not there yet go pale with them (print-comparison-view.tsx).
 */
function lay(skin: HTMLElement, code: MethodProcess, inks: number) {
  for (const canvas of skin.querySelectorAll<HTMLElement>("[data-inks]"))
    canvas.style.opacity = Number(canvas.dataset.inks) >= inks ? "1" : "";
  const all = inks === SEEN[code];
  document.querySelectorAll<HTMLElement>(`[data-discs="${code}"] > *`).forEach((disc, index) => {
    disc.style.opacity = all || index < inks ? "" : "0.18";
  });
}

/** A hand that goes over a skin from the left prints it: one ink more at every step, and all of them at the last. */
function sweep(event: PointerEvent<HTMLElement>, code: MethodProcess) {
  // A page that turns under a resting hand reports a move as well: it has gone nowhere.
  if (event.type === "pointermove" && !event.movementX && !event.movementY) return;
  const { left, width } = event.currentTarget.getBoundingClientRect();
  const step = Math.floor(((event.clientX - left) / width) * SEEN[code]) + 1;
  lay(event.currentTarget, code, Math.max(1, Math.min(SEEN[code], step)));
}

const under = (code: MethodProcess) => ({
  onPointerDown: (event: PointerEvent<HTMLElement>) => sweep(event, code),
  onPointerMove: (event: PointerEvent<HTMLElement>) => sweep(event, code),
  onPointerLeave: (event: PointerEvent<HTMLElement>) => lay(event.currentTarget, code, SEEN[code]),
});

/**
 * The skin of every method's orange, from one edge of the window to the other: so near that one sees what lies on the
 * paper. The picture of the opening stands there from the start; one drawn for this very size takes its place. For the
 * eye only: the table under it says the same. `null` holds the place of a method the page has no picture of.
 */
export function Skins({ codes }: { codes: readonly (MethodProcess | null)[] }) {
  const band = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = band.current;
    if (!element || typeof requestIdleCallback !== "function") return;
    let stop = () => {};
    let gone = false;
    const draw = async () => {
      const { drawSkins } = await import("./draw-skins");
      stop();
      if (gone) return;
      const drawing = new AbortController();
      const rest = inIdle(drawSkins(element, drawing.signal));
      stop = () => {
        rest();
        drawing.abort();
      };
    };
    void draw();
    let size = `${element.offsetWidth}x${element.offsetHeight}`;
    let timer = 0;
    const watcher = new ResizeObserver(() => {
      const now = `${element.offsetWidth}x${element.offsetHeight}`;
      if (now === size) return;
      size = now;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void draw(), RESTS);
    });
    watcher.observe(element);
    return () => {
      gone = true;
      stop();
      window.clearTimeout(timer);
      watcher.disconnect();
    };
  }, []);
  return (
    <div ref={band} aria-hidden="true" className={css.skins}>
      {codes.map((code, index) => (
        <div key={code ?? index} className={css.skin} {...(code ? under(code) : null)}>
          {code ? (
            <div className={css.lens}>
              <Image src={MARK[code]} alt="" {...markImage} className={css.picture} />
              <canvas data-skin={code} className={cn(css.sharp, css.whole)} />
              {Array.from({ length: SEEN[code] - 1 }, (_, i) => SEEN[code] - 1 - i).map((inks) => (
                <canvas
                  key={inks}
                  data-skin={code}
                  data-inks={inks}
                  className={cn(css.sharp, css.fewer)}
                />
              ))}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
