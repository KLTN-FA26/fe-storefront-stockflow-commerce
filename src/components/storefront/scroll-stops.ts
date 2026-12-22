/**
 * Full screens to scroll by. A page marks its sections with `data-stop`; each stands right under the sticky header, and
 * one gesture of the wheel takes the page calmly to the next one, however hard it was thrown. A section taller than the
 * window, a running text above all, scrolls freely to its edge, and only from there does a gesture go on.
 *
 * Only the wheel is ever taken over, and not where something under the pointer scrolls by itself. Keys, the scroll bar,
 * Tab, links, a found word and the way back work as everywhere; when they leave the page between two screens it is
 * brought to one. A visitor who asked for less motion scrolls freely.
 */

/** Where the page may rest: a screen has one place, a section taller than the window all of `from` to `to`. */
export interface Stop {
  from: number;
  to: number;
}

/** One screen's travel, and a slip of less than `SLIP` of the window put right, in ms. */
const TRAVEL = 1100;
const NUDGE = 420;
/** So much more for every further screen a link leads over. */
const FURTHER = 150;
const SLIP = 0.15;
/** How long the page stands on a screen before a hand that keeps turning takes it on, in ms. */
const DWELL = 500;
/** Wheel input after this much quiet, in ms, is a new gesture. */
const FRESH = 200;
/** Less than this in all, in px, is a finger laid down, not a gesture. */
const TREMBLE = 4;
/** After a key, and after anything else, the page is still for this long before it is brought to a screen, in ms. */
const KEY_REST = 110;
const OTHER_REST = 360;
/** Past a screen by less than this share of the window, a key still meant that screen. */
const PAST = 0.04;
const EXACT = 1;
/** One line of a wheel that counts in lines, in px. */
const LINE = 33;

/** The places of a page `end` px long, from its sections' tops and heights and the `room` under the header. */
export function stopsOf(
  sections: readonly { top: number; height: number }[],
  room: number,
  end: number,
): Stop[] {
  const stops: Stop[] = [];
  for (const { top, height } of sections) {
    // The last links and the footer make one screen; a few pixels between them do not make two.
    const from = top > end - room * PAST ? end : top;
    if (stops.at(-1)?.from === from) continue;
    const to = height <= room + EXACT ? from : Math.min(end, top + height - room);
    stops.push({ from, to: Math.max(from, to) });
  }
  if (stops.length > 0 && stops.at(-1)!.to < end - EXACT) stops.push({ from: end, to: end });
  return stops;
}

/** Where the next screen down (1) or up (-1) from `y` is, or null at either end. */
export function onward(stops: readonly Stop[], y: number, way: 1 | -1): number | null {
  if (way > 0) return stops.find(({ from }) => from > y + EXACT)?.from ?? null;
  return stops.findLast(({ to }) => to < y - EXACT)?.to ?? null;
}

const nearest = (stops: readonly Stop[], y: number) =>
  stops.reduce((best, { from, to }) => {
    const place = Math.min(to, Math.max(from, y));
    return Math.abs(place - y) < Math.abs(best - y) ? place : best;
  }, stops[0]?.from ?? y);

/** Where a page left at `y` belongs. `way`: a key sent it that way; 0: a dragged bar, a found word, the way back. */
export function restFor(stops: readonly Stop[], y: number, way: 1 | -1 | 0, room: number): number {
  const near = nearest(stops, y);
  if (way === 0 || Math.abs(near - y) <= room * PAST) return near;
  return onward(stops, y, way) ?? near;
}

/**
 * Tells a push of the hand from the wheel's own running on. A touchpad keeps sending ever smaller steps for a second or
 * two after the fingers have left it; a hand that keeps turning sends steps that do not shrink.
 */
export class Hand {
  private steps: { at: number; size: number }[] = [];
  private way = 0;
  private sum = 0;

  /** `fresh`: a new gesture, or one that has turned round; `pushing`: the hand is at it still. */
  feel(delta: number, at: number): { fresh: boolean; pushing: boolean } {
    const size = Math.abs(delta);
    const before = this.steps.at(-1);
    const turned = Math.sign(delta) !== this.way;
    if (!before || turned || at - before.at >= FRESH) {
      this.steps = [];
      this.sum = 0;
      this.way = Math.sign(delta);
    }
    const had = this.sum;
    this.sum += size;
    this.steps = [...this.steps.filter((step) => at - step.at < 2 * FRESH), { at, size }];
    const mean = (from: number, to: number) => {
      const part = this.steps.filter((step) => at - step.at >= from && at - step.at < to);
      return part.reduce((total, step) => total + step.size, 0) / part.length;
    };
    return {
      fresh: had < TREMBLE && this.sum >= TREMBLE,
      pushing: mean(0, 0.6 * FRESH) >= Math.max(8, 0.9 * mean(FRESH, 2 * FRESH)),
    };
  }
}

/** From 0 to 1: sets off softly and takes long to come to a stand. */
export const ease = (t: number) => 1 - (1 - t ** 1.9) ** 3.4;
/** What is left of the speed the page had when it set off: turned back halfway it runs out before it returns. */
const carry = (t: number) => t * (1 - t) ** 5;

const KEYS_DOWN = new Set(["ArrowDown", "PageDown", " ", "End"]);
const KEYS_UP = new Set(["ArrowUp", "PageUp", "Home"]);

/** Whether something between the pointer and the page takes this wheel for itself. */
function taken(event: WheelEvent): boolean {
  if (event.defaultPrevented || document.body.hasAttribute("data-scroll-locked")) return true;
  for (let element = event.target as Element | null; element; element = element.parentElement) {
    if (element === document.body || element === document.documentElement) return false;
    if (element.scrollHeight <= element.clientHeight + EXACT) continue;
    if (/auto|scroll/.test(getComputedStyle(element).overflowY)) return true;
  }
  return false;
}

/** The page the browser itself opened: it may already be gliding to the section in the address. */
let firstPage = true;

/** Starts the stops of the page in `root`; the answer ends them. */
export function startScrollStops(root: HTMLElement): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => undefined;
  const wheel = new Hand();
  let stops: Stop[] = [];
  let room = 0;
  let end = 0;
  /** The travel under way: where to, and which way it goes. */
  let travel: { frame: number; goal: number; way: number } | null = null;
  /** Where the page last stood, as a stop and how far into it, so it stands there again in another window. */
  let stood = { index: -1, into: 0 };
  let set = scrollY;
  let speed = 0;
  /** When the last travel ended. */
  let since = -DWELL;
  let queued = 0;
  /** The gesture that brought the page here is not over yet. */
  let spent = false;
  let timer = 0;
  let by: "key" | "tab" | "other" = "other";
  let way: 1 | -1 | 0 = 0;
  let held = false;
  /** The link within the page that was just followed: the name of its target. */
  let linked: string | null = null;

  const measure = () => {
    const header = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
    room = innerHeight - header;
    end = document.documentElement.scrollHeight - innerHeight;
    const sections = Array.from(root.querySelectorAll("[data-stop]"), (section) => {
      const { top, height } = section.getBoundingClientRect();
      return { top: Math.max(0, top + scrollY - header), height };
    });
    stops = stopsOf(sections, room, end);
  };
  const go = (y: number) => {
    scrollTo({ top: y, behavior: "instant" });
    set = scrollY;
  };
  const halt = () => {
    if (travel) cancelAnimationFrame(travel.frame);
    travel = null;
    speed = 0;
    clearTimeout(queued);
    queued = 0;
  };
  const arrived = () => {
    travel = null;
    speed = 0;
    by = "other";
    way = 0;
    const index = stops.findIndex(
      ({ from, to }) => scrollY >= from - EXACT && scrollY <= to + EXACT,
    );
    stood = { index, into: index < 0 ? 0 : scrollY - stops[index]!.from };
  };

  /** Where the page stands for `target` to be read: its whole screen, or in a text the target itself at the top. */
  const placeOf = (target: Element) => {
    measure();
    const top = target.getBoundingClientRect().top + scrollY;
    const stop = stops.findLast(({ from }) => from <= top - (innerHeight - room) + EXACT);
    const { from, to } = stop ?? stops[0]!;
    return Math.min(to, Math.max(from, top - parseFloat(getComputedStyle(target).scrollMarginTop)));
  };
  const setOut = (goal: number) => {
    const carried = speed;
    halt();
    clearTimeout(timer);
    const start = scrollY;
    const far = Math.abs(goal - start);
    const time =
      far < room * SLIP ? NUDGE : TRAVEL + FURTHER * Math.min(4, Math.max(0, far / room - 1));
    let gone = 0;
    let last = performance.now();
    const step = (now: number) => {
      if (!travel) return;
      // The bar, a link, a found word: something else has the page now.
      if (Math.abs(scrollY - set) > 60) return other();
      // A frame that came late moves the page no further than one that came in time.
      const passed = Math.min(50, Math.max(1, now - last));
      gone += passed;
      last = now;
      const t = Math.min(1, gone / time);
      const before = scrollY;
      go(t < 1 ? start + (goal - start) * ease(t) + carried * time * carry(t) : goal);
      speed = (scrollY - before) / passed;
      if (t < 1) travel.frame = requestAnimationFrame(step);
      else {
        since = now;
        arrived();
      }
    };
    set = start;
    travel = { goal, way: Math.sign(goal - start), frame: requestAnimationFrame(step) };
  };

  const settle = () => {
    if (held || travel || queued || stops.length === 0) return;
    measure();
    const y = scrollY;
    let goal = restFor(stops, y, by === "key" ? way : 0, room);
    const section = by === "tab" ? document.activeElement?.closest("[data-stop]") : null;
    if (section) {
      // The whole screen the focus is in; in a text taller than the window it stays where the browser put it.
      const top = section.getBoundingClientRect().top + y - (innerHeight - room);
      const stop = stops.findLast(({ from }) => from <= top + EXACT) ?? stops[0]!;
      goal = Math.min(stop.to, Math.max(stop.from, y));
    }
    if (Math.abs(goal - y) <= EXACT) arrived();
    else setOut(goal);
  };
  const wait = () => {
    clearTimeout(timer);
    timer = window.setTimeout(settle, by === "other" ? OTHER_REST : KEY_REST);
  };
  const other = () => {
    halt();
    by = "other";
    wait();
  };

  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey || stops.length === 0) return;
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || taken(event)) return;
    const unit = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? LINE : room;
    const delta = event.deltaY * unit;
    const down = delta > 0 ? 1 : -1;
    const now = performance.now();
    const { fresh, pushing } = wheel.feel(delta, now);
    if (travel) {
      event.preventDefault();
      if (!fresh || down === travel.way) return;
      // Turned round on the way: back to the screen it is leaving, even when it has hardly left it.
      const back = onward(stops, scrollY + 2 * travel.way, down);
      if (back !== null) setOut(back);
      return;
    }
    if (fresh) measure();
    const y = scrollY;
    const rested = now - since;
    const asked = spent ? fresh || (pushing && rested >= DWELL) : fresh || pushing;
    const inside = stops.find(({ from, to }) => y >= from - EXACT && y <= to + EXACT);
    const left = inside ? (down > 0 ? inside.to - y : y - inside.from) : 0;
    if (left > Math.abs(delta)) {
      // Within a text the page is the visitor's, once the gesture that led here is over.
      if (asked) spent = false;
      if (spent) event.preventDefault();
      by = "other";
      return;
    }
    const goal = left > EXACT ? y + down * left : onward(stops, y, down);
    if (goal === null) return;
    event.preventDefault();
    if (!asked && left <= EXACT) return;
    const early = spent && left <= EXACT ? DWELL - rested : 0;
    spent = true;
    if (early <= 0) return setOut(goal);
    // Asked for while the page has only just come to a stand: it goes on once it has stood.
    clearTimeout(queued);
    queued = window.setTimeout(() => {
      queued = 0;
      if (!travel) setOut(goal);
    }, early);
  };
  const onScroll = () => {
    if (travel || Math.abs(scrollY - set) <= EXACT) return;
    set = scrollY;
    const target = linked ? document.getElementById(linked) : null;
    linked = null;
    // At the page's own pace, and to the whole screen its target is on.
    if (target) return setOut(placeOf(target));
    if (by === "tab") return settle();
    wait();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === "Tab") {
      halt();
      by = "tab";
      return wait();
    }
    const typing = (event.target as Element).closest?.("input,textarea,select,[contenteditable]");
    const pressing = event.key === " " && (event.target as Element).closest?.("button,a,summary");
    if (typing || pressing) return;
    const up = KEYS_UP.has(event.key) || (event.key === " " && event.shiftKey);
    if (!up && !KEYS_DOWN.has(event.key)) return;
    halt();
    by = "key";
    way = up ? -1 : 1;
    wait();
  };
  const onDown = (event: PointerEvent) => {
    linked = null;
    // The scroll bar never tells when it is let go; it counts as at rest once it is held still.
    if (event.clientX >= document.documentElement.clientWidth) other();
    else held = true;
  };
  const onUp = () => {
    held = false;
    if (!travel) wait();
  };
  const onTouch = (event: TouchEvent) => {
    held = event.touches.length > 0;
    if (held) halt();
    else wait();
  };
  const onClick = (event: MouseEvent) => {
    const link = (event.target as Element).closest?.<HTMLAnchorElement>("a[href*='#']");
    if (link?.pathname !== location.pathname) return;
    halt();
    linked = decodeURIComponent(link.hash.slice(1));
  };
  /** Another window, another zoom, a section that grew: the page stands on the same screen as before. */
  const onSize = () => {
    const { index, into } = stood;
    measure();
    const stop = stops[index];
    if (!stop || held) return;
    if (travel) {
      const goal = nearest(stops, travel.goal);
      if (Math.abs(goal - travel.goal) > EXACT) setOut(goal);
      return;
    }
    go(Math.min(stop.to, stop.from + into));
  };

  measure();
  arrived();
  // Opened at a section of the page; one the visitor comes back to stands where the browser put it.
  const named = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
  const opened = scrollY <= EXACT || (firstPage && entry?.type === "navigate");
  firstPage = false;
  if (named && root.contains(named) && stops.length > 0 && opened) {
    go(placeOf(named));
    arrived();
  }
  wait();
  const size = new ResizeObserver(() => {
    if (Math.abs(scrollY - set) <= EXACT) onSize();
  });
  size.observe(root);
  // The footer is outside the page's own part and grows when the company's details arrive: the last screen moves with it.
  size.observe(document.body);
  const quiet = { passive: true } as const;
  const ears: readonly (readonly [string, (event: never) => void, AddEventListenerOptions])[] = [
    ["wheel", onWheel, { passive: false }],
    ["scroll", onScroll, quiet],
    ["keydown", onKey, quiet],
    ["pointerdown", onDown, quiet],
    ["pointerup", onUp, quiet],
    ["pointercancel", onUp, quiet],
    ["touchstart", onTouch, quiet],
    ["touchend", onTouch, quiet],
    ["touchcancel", onTouch, quiet],
    ["click", onClick, quiet],
    ["resize", onSize, quiet],
  ];
  for (const [name, ear, how] of ears) addEventListener(name, ear as EventListener, how);
  return () => {
    halt();
    clearTimeout(timer);
    size.disconnect();
    for (const [name, ear] of ears) removeEventListener(name, ear as EventListener);
  };
}
