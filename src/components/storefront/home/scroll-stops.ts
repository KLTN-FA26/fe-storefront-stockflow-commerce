/**
 * The page comes to rest on whole screens. When the hand has left it between two stops it is brought on to the next one
 * the way the hand was going, never back against it. It takes no input away: it only scrolls a page nobody is moving,
 * and any input ends that at once. It knows nothing of what the stops show.
 */

/** Seconds without input before the page is brought on, and before a scrollbar still held down is taken for let go. */
const PATIENCE = 0.11;
const GRIP = 1;
/** Pixels off a stop that are a trembling hand and no wish to leave it. */
const TREMBLE = 8;
/** Seconds for a page's travel, and for a slow one: a start and so much more a pixel, at most. */
const PAGE = { from: 0.45, more: 0.0003, most: 0.65 };
const SLOW = { from: 0.4, more: 0.0016, most: 1.3 };

export interface Stop {
  /** Pixels down the page, from the top. Between `from` and `to` the page may rest anywhere: more than a window. */
  from: number;
  to: number;
  /** What lies between this stop and a slow neighbour is worth watching. */
  slow?: boolean;
}

/** The stop a page left at `y` is brought to. `way`: 1 down, -1 up, 0 it was no hand that moved it. */
export function stopFor(stops: readonly Stop[], y: number, way: number): number {
  const off = stops.map(({ from, to }) => Math.max(from - y, y - to, 0));
  const nearest = off.indexOf(Math.min(...off));
  if (way === 0 || off[nearest]! <= TREMBLE) return nearest;
  if (way > 0) {
    const next = stops.findIndex(({ from }) => from > y);
    return next < 0 ? stops.length - 1 : next;
  }
  return Math.max(
    0,
    stops.findLastIndex(({ to }) => to < y),
  );
}

/** Seconds a travel takes. */
export function travelTime(stops: readonly Stop[], from: number, to: number): number {
  const between = (index: number) => stops[index]?.slow === true;
  const after = stops.findIndex((stop) => stop.from >= Math.max(from, to) - 1);
  const pace = after > 0 && between(after) && between(after - 1) ? SLOW : PAGE;
  return Math.min(pace.most, pace.from + Math.abs(to - from) * pace.more);
}

/** From 0 to 1 and to a stand, setting off at the speed (`start`) the page already has. */
export const carried = (p: number, start: number) =>
  start * (p - 2 * p * p + p * p * p) + p * p * (3 - 2 * p);

/** Which keys move a page, and which way; the page is let run by itself after Home and End. */
const KEYS: Record<string, number> = { PageDown: 1, " ": 1, ArrowDown: 1, PageUp: -1, ArrowUp: -1 };
const ENDS = ["Home", "End"];

export function createScrollStops({
  stops,
  focused = () => null,
  page = window,
}: {
  /** In order down the page; asked for whenever they are needed, as they move with the window and what is open. */
  stops: () => readonly Stop[];
  /** Where on the page the element that took the focus stands. */
  focused?: () => number | null;
  page?: Window;
}) {
  let seen = page.scrollY;
  let speed = 0;
  let way = 0;
  /** Seconds since the last input, and since the page last moved. */
  let quiet = 0;
  let stood = 0;
  /** The hand's own scroll is still running out: it is taken over, not waited for. */
  let taking = false;
  let fingers = false;
  let grip = false;
  let tabbed = false;
  let resting = false;
  let at: { index: number; into: number } | null = null;
  let glide: { from: number; to: number; start: number; gone: number; takes: number } | null = null;
  let frame = 0;
  let last = 0;

  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = page.requestAnimationFrame(loop);
  };
  const hand = (next: number, takes: boolean) => {
    glide = null;
    quiet = 0;
    stood = 0;
    if (next) way = next;
    taking = takes;
    tabbed = false;
    resting = false;
    wake();
  };
  const to = (y: number) => page.scrollTo({ top: y, behavior: "instant" });

  const settle = () => {
    const all = stops();
    if (all.length === 0) return rest();
    const y = page.scrollY;
    const focus = tabbed ? focused() : null;
    const index =
      focus === null
        ? stopFor(all, y, way)
        : Math.max(
            0,
            all.findLastIndex(({ from }) => from <= focus + 1),
          );
    const stop = all[index]!;
    const goal = Math.min(stop.to, Math.max(stop.from, y));
    at = { index, into: goal - stop.from };
    if (Math.abs(goal - y) <= 1) return rest();
    const takes = travelTime(all, y, goal);
    const start = Math.min(2.4, Math.max(0, (speed * takes) / (goal - y)));
    glide = { from: y, to: goal, start, gone: 0, takes };
  };
  const rest = () => {
    resting = true;
    glide = null;
    way = 0;
    speed = 0;
    tabbed = false;
    taking = false;
  };

  const step = (dt: number) => {
    const y = page.scrollY;
    if (glide) {
      // Nothing but a hand on the scrollbar moves a page this far from under it.
      if (Math.abs(y - seen) > 60) {
        way = Math.sign(y - seen);
        glide = null;
      } else {
        glide.gone = Math.min(glide.takes, glide.gone + dt);
        const p = glide.gone / glide.takes;
        to(glide.from + (glide.to - glide.from) * carried(p, glide.start));
        seen = page.scrollY;
        if (p === 1) rest();
        return;
      }
    }
    quiet += dt;
    if (Math.abs(y - seen) > 0.5) {
      if (dt > 0) speed = (y - seen) / dt;
      // No key and no wheel: the scrollbar is a hand too, a jump within the page is not (`way` stays 0 for it).
      if (way === 0 && grip) way = Math.sign(y - seen);
      stood = 0;
    } else {
      stood += dt;
      if (stood > 0.05) speed = 0;
    }
    seen = y;
    if (fingers) return;
    if (taking ? quiet >= PATIENCE : stood >= (grip ? GRIP : PATIENCE)) settle();
  };

  function loop(now: number) {
    frame = 0;
    // A frame that came late moves the page no further than one that came in time.
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    if (!resting) frame = page.requestAnimationFrame(loop);
  }

  const wheel = (event: WheelEvent) => {
    if (!event.ctrlKey && event.deltaY) hand(Math.sign(event.deltaY), true);
  };
  const key = (event: KeyboardEvent) => {
    const typing = (event.target as Element | null)?.closest?.(
      "input, textarea, select, button, summary, [contenteditable]",
    );
    if (event.key === "Tab") {
      hand(0, false);
      way = 0;
      tabbed = true;
    } else if (event.ctrlKey || event.altKey || event.metaKey) return;
    else if (ENDS.includes(event.key) && !typing) hand(event.key === "End" ? 1 : -1, false);
    else if (KEYS[event.key] && !(typing && event.key === " "))
      hand(event.key === " " && event.shiftKey ? -1 : KEYS[event.key]!, true);
  };
  const press = (event: PointerEvent) => {
    grip = event.clientX >= page.document.documentElement.clientWidth;
    if (grip || glide) hand(0, false);
  };
  const free = (event: PointerEvent) => {
    if (event.buttons || !grip) return;
    grip = false;
    stood = 0;
    wake();
  };
  const touch = (event: TouchEvent) => {
    fingers = event.touches.length > 0;
    hand(0, false);
  };
  const moved = () => {
    if (glide || !resting) return;
    if (Math.abs(page.scrollY - seen) <= 1) return;
    resting = false;
    stood = 0;
    wake();
  };
  /** Another window, another zoom: the same stop stands where it stood. */
  const resized = () => {
    const stop = at && stops()[at.index];
    if (!stop || (!resting && !glide)) return;
    to(Math.min(stop.to, stop.from + at!.into));
    seen = page.scrollY;
    rest();
  };

  const passive = { passive: true } as const;
  page.addEventListener("wheel", wheel, passive);
  page.addEventListener("keydown", key, passive);
  page.addEventListener("pointerdown", press, passive);
  page.addEventListener("pointermove", free, passive);
  page.addEventListener("pointerup", free, passive);
  for (const name of ["touchstart", "touchend", "touchcancel"] as const)
    page.addEventListener(name, touch, passive);
  page.addEventListener("scroll", moved, passive);
  page.addEventListener("resize", resized);
  wake();

  return {
    dispose() {
      page.cancelAnimationFrame(frame);
      page.removeEventListener("wheel", wheel);
      page.removeEventListener("keydown", key);
      page.removeEventListener("pointerdown", press);
      page.removeEventListener("pointermove", free);
      page.removeEventListener("pointerup", free);
      for (const name of ["touchstart", "touchend", "touchcancel"] as const)
        page.removeEventListener(name, touch);
      page.removeEventListener("scroll", moved);
      page.removeEventListener("resize", resized);
    },
  };
}
