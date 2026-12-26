import { useEffect, useState } from "react";

/**
 * Whether what is on the page is still held back for something it waits for: once only, and for `ms` at most. From then on
 * it is shown without that, and never taken away again for a later wait.
 */
export function useFirstWait(waiting: boolean, ms: number): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setOver(true), waiting ? ms : 0);
    return () => window.clearTimeout(timer);
  }, [waiting, ms]);
  return waiting && !over;
}
