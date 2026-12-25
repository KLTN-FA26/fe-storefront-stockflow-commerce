"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("hashchange", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("hashchange", notify);
  };
}

/** An address cut short in its middle (`#50%`) names nothing: decoding it throws. */
const read = () => {
  try {
    return decodeURIComponent(window.location.hash.slice(1));
  } catch {
    return "";
  }
};

/** Longer than the ink takes to cover the answer before it (wall.module.css). */
const COVERED = 700;

/**
 * Which question is open. The page's address says it, so an answer can be sent to somebody, a reload keeps it and the
 * way back from another page leads to it; without one, or with one that means nothing here, it is `first`. `last` is the
 * question open before, for as long as its answer is being covered.
 */
export function useOpenQuestion(first: string, meant: (address: string) => string | undefined) {
  const address = useSyncExternalStore(subscribe, read, () => "");
  const open = meant(address) ?? first;
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    if (!last) return;
    const timer = window.setTimeout(() => setLast(null), COVERED);
    return () => window.clearTimeout(timer);
  }, [last]);

  const show = useCallback(
    (question: string) => {
      if (question === open) return;
      setLast(open);
      // With the router's own state: it takes the entry for one of its own, and nothing on the page is asked for again.
      window.history.replaceState(window.history.state, "", `#${question}`);
      for (const notify of listeners) notify();
    },
    [open],
  );
  return { open, last: last === open ? null : last, show };
}
