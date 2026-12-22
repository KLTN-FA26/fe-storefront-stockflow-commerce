"use client";

import Image from "next/image";
import { useState, type PointerEvent, type ReactNode } from "react";

/**
 * A printer's loupe over a printed picture: it follows the pointer and shows the dots under it three times as large.
 * For the eye only; the words beside the picture say what it would show. `src` is asked for when the pointer comes.
 */
export function Loupe({ src, children }: { src: string; children: ReactNode }) {
  const [near, setNear] = useState(false);
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const frame = event.currentTarget;
    const box = frame.getBoundingClientRect();
    frame.style.setProperty("--x", ((event.clientX - box.left) / box.width).toFixed(4));
    frame.style.setProperty("--y", ((event.clientY - box.top) / box.height).toFixed(4));
    setNear(true);
  };
  return (
    <div
      onPointerEnter={follow}
      onPointerMove={follow}
      className="group/loupe [container-type:inline-size] relative cursor-crosshair"
    >
      {children}
      {near ? (
        <span
          aria-hidden="true"
          className="border-stock-ink bg-stock-paper pointer-events-none absolute top-[calc(var(--y)*100%)] left-[calc(var(--x)*100%)] z-10 size-[11rem] -translate-x-1/2 -translate-y-1/2 scale-75 overflow-clip rounded-full border-[3px] opacity-0 [box-shadow:var(--sh-leaf)] transition-[opacity,scale] duration-200 group-hover/loupe:scale-100 group-hover/loupe:opacity-100"
        >
          <span className="absolute top-[calc(5.3rem-var(--y)*333.3cqw)] left-[calc(5.3rem-var(--x)*300cqw)] block h-[333.3cqw] w-[300cqw]">
            <Image src={src} alt="" fill sizes="900px" className="mix-blend-multiply" />
          </span>
        </span>
      ) : null}
    </div>
  );
}
