"use client";

import { useEffect, useEffectEvent, useRef } from "react";

/** How far above the window the next older messages are already asked for. */
const AHEAD = "400px 0px 0px";

/** Reads further back by itself as the customer nears the beginning; the button stays for the keyboard. */
export function OlderMessages({ busy, onLoad }: { busy: boolean; onLoad: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const load = useEffectEvent(() => {
    if (!busy) onLoad();
  });
  useEffect(() => {
    if (!row.current || typeof IntersectionObserver === "undefined") return;
    const root = row.current.closest('[role="log"]');
    const near = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load();
      },
      { root, rootMargin: AHEAD },
    );
    near.observe(row.current);
    return () => near.disconnect();
    // Asked again after each page: what came in may still leave the row in sight.
  }, [busy]);
  return (
    <div ref={row} className="flex justify-center">
      <button
        type="button"
        disabled={busy}
        onClick={onLoad}
        className="text-note text-ink-secondary hover:text-ink-primary min-h-11 px-4 font-medium underline underline-offset-4 disabled:no-underline"
      >
        {busy ? "Đang tải tin nhắn cũ" : "Xem tin nhắn cũ hơn"}
      </button>
    </div>
  );
}
