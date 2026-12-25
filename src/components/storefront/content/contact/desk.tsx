"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { DEFAULT_NAME, inkCalled } from "@/components/storefront/home/cup-demo-artwork";
import { useTriedPrint } from "@/components/storefront/home/tried-print";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";
import { CONTACT } from "@/content/pages/contact";

import { everyMoment } from "./by-the-clock";
import { hoursAt } from "./working-hours";

/** `task` once the browser has nothing better to do; where it cannot say, a moment later. */
function whenIdle(task: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(task, { timeout: 2000 });
    return () => cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 200);
  return () => window.clearTimeout(id);
}
const idle = () => new Promise<void>((resolve) => void whenIdle(resolve));

/** One picture of the desk, with the visitor's print on its cup as soon as both are there. */
function DeskPicture({
  src,
  ink,
  name,
  className,
}: {
  src: string;
  ink: string;
  name: string;
  className: string;
}) {
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const cup = useRef<HTMLCanvasElement>(null);
  const hydrated = useHydrated();

  useEffect(() => {
    if (!photo || !hydrated) return;
    let gone = false;
    void (async () => {
      const [{ unrolled, drawDeskCup }] = await Promise.all([import("./desk-cup"), photo.decode()]);
      await idle();
      const band = await unrolled(ink, name);
      await idle();
      if (gone || !cup.current) return;
      drawDeskCup(cup.current, photo, band);
      cup.current.dataset.drawn = "";
    })().catch(() => {
      // Where it cannot be drawn the cup stays white.
    });
    return () => {
      gone = true;
    };
  }, [photo, hydrated, ink, name]);

  return (
    <div className={cn("absolute inset-0", className)}>
      <Image
        src={src}
        alt=""
        fill
        sizes={CONTACT.picture.sizes}
        onLoad={(event) => setPhoto(event.currentTarget)}
      />
      {/* `CUP` of desk-cup.ts, in shares of the photograph. */}
      <canvas
        ref={cup}
        width={1}
        height={1}
        aria-hidden="true"
        className="absolute top-[58.413%] left-[19.643%] h-[29.841%] w-[15.179%] opacity-0 transition-opacity duration-500 data-drawn:opacity-100"
      />
    </div>
  );
}

/** Before the hour turns, time enough for the other picture to come. */
const SOON = 5 * 60_000;

/**
 * The desk before the workshop's window, as tall as the window and out to its edge. Its lamp keeps the working hours
 * (by-the-clock.tsx): only the picture of this hour is fetched, the other one shortly before the hour turns while the
 * page is open, and it fades over the first.
 */
export function Desk({ className }: { className?: string }) {
  const tried = useTriedPrint();
  const name = tried.name.trim() || DEFAULT_NAME;
  const print = { ink: inkCalled(tried.ink).colour, name };
  const [both, setBoth] = useState(false);
  useEffect(() => {
    const first = hoursAt(Date.now());
    return everyMoment(() => {
      if (hoursAt(Date.now() + SOON) !== first) setBoth(true);
    });
  }, []);

  return (
    <div
      role="img"
      aria-label={CONTACT.picture.alt(name)}
      className={cn("[container-type:size] overflow-clip", className)}
    >
      {/* As large as covers the field; what is too much goes from above and from the right. */}
      <div className="absolute top-[calc((100cqh-var(--wide)*0.5625)*0.7)] left-0 aspect-video w-[var(--wide)] [--wide:max(100cqw,100cqh*16/9)]">
        <DeskPicture
          {...print}
          src={CONTACT.picture.lit}
          className={both ? "" : "group-data-[hours=out]/clock:hidden"}
        />
        <DeskPicture
          {...print}
          src={CONTACT.picture.out}
          className={cn(
            "opacity-0 transition-opacity duration-600 group-data-[hours=out]/clock:opacity-100",
            both ? "" : "hidden group-data-[hours=out]/clock:block",
          )}
        />
      </div>
    </div>
  );
}
