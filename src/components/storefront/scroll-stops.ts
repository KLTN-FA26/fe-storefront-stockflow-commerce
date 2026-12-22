/**
 * The one way the public pages and the landing are scrolled (screen-stops.tsx sets it up for either).
 *
 * The page goes from one whole screen to the next, one a gesture, however hard the wheel is thrown, at the pace of a
 * camera on a dolly. A hand that keeps turning goes on after a rest at every stop; what a touchpad runs out by itself
 * is no gesture. The wheel is taken over for it, and only the wheel: not to zoom, not over what scrolls by itself and
 * not within a section longer than the window. Keys, the scrollbar and anchors keep working and end on a stop too.
 * It knows nothing of what the stops show.
 */

export interface Stop {
  /** Pixels down the page, from the top. Between `from` and `to` the page may rest anywhere: more than a window. */
  from: number;
  to: number;
  /** Seconds the way here from the stop before takes, and back; a page's own when not said. */
  takes?: number | undefined;
}

/** Seconds from one section to the next, and what every further window of a longer way adds. */
const PAGE = 1.1;
const FURTHER = 0.15;
/** Seconds each stop is held for a hand that keeps turning. */
const DWELL = 0.5;
/** Seconds a page moved by something else stands before it is brought to a stop, and one whose scrollbar is held. */
const PATIENCE = 0.11;
const GRIP = 1;
/** Two stops nearer than this are one, the later: the page cannot be scrolled past its end. */
const APART = 48;
/** Pixels off a stop that count as on it. */
const NEAR = 8;
/** Seconds of the dark a far jump goes through: down and up again. */
const DARK = { down: 0.4, up: 0.7 };

/** A page's stops in order, none past its `end`, which is always the last of them. */
export function stopsUpTo(end: number, stops: readonly Stop[]): Stop[] {
  return [...stops, { from: end, to: end }]
    .map((stop) => ({ ...stop, from: Math.min(end, stop.from), to: Math.min(end, stop.to) }))
    .filter((stop, index, those) => {
      const next = those[index + 1];
      return !next || next.from - stop.from >= APART;
    });
}

/** The stop a page at `y` goes to. `way`: 1 down, -1 up, 0 the nearest. */
export function stopFor(stops: readonly Stop[], y: number, way: number): number {
  if (way > 0) {
    const next = stops.findIndex(({ from }) => from > y);
    return next < 0 ? stops.length - 1 : next;
  }
  if (way < 0)
    return Math.max(
      0,
      stops.findLastIndex(({ to }) => to < y),
    );
  const off = stops.map(({ from, to }) => Math.max(from - y, y - to, 0));
  return off.indexOf(Math.min(...off));
}

/** Seconds from `y` to a stop: the whole way's time, or less for a part of it. */
export function travelTime(stops: readonly Stop[], y: number, index: number): number {
  const stop = stops[index]!;
  const up = y > stop.to;
  const other = stops[up ? index + 1 : index - 1];
  const takes = (up ? other?.takes : stop.takes) ?? PAGE;
  const goal = up ? stop.to : stop.from;
  const whole = other ? Math.abs((up ? other.from : other.to) - goal) : 1;
  const share = Math.min(1, Math.abs(goal - y) / Math.max(1, whole));
  return takes * (0.35 + 0.65 * Math.sqrt(share));
}

/** Where the camera has come up to speed and where it begins to slow down, in shares of the time. */
const UP = 0.16;
const DOWN = 0.46;
const ramp = (u: number) => u * u * u - (u * u * u * u) / 2;

/**
 * How far a travel is at a share of its time, 0 to 1 of it. It sets off softly from the speed it already has (`start`, in
 * whole ways a whole time; under 0 when the hand has turned), goes at one speed and takes half its time to come to rest.
 */
export function dolly(p: number, start = 0): number {
  const top = (1 - (UP * start) / 2) / (UP / 2 + (DOWN - UP) + (1 - DOWN) / 2);
  if (p >= 1) return 1;
  if (p < UP) return start * p + (top - start) * UP * ramp(p / UP);
  const past = (UP * (start + top)) / 2;
  if (p < DOWN) return past + top * (p - UP);
  const slow = 1 - DOWN;
  return past + top * (DOWN - UP) + top * (p - DOWN - slow * ramp((p - DOWN) / slow));
}

export type Gesture = "new" | "turning" | "running out";

/** Tells a hand on the wheel or the touchpad from the run-out a touchpad adds to a push. */
export function createGestures() {
  let events: { at: number; size: number; way: number }[] = [];
  const mean = (some: readonly { size: number }[]) =>
    some.reduce((sum, { size }) => sum + size, 0) / Math.max(1, some.length);
  /** `at` in milliseconds. */
  return (at: number, delta: number): Gesture => {
    const event = { at, size: Math.abs(delta), way: Math.sign(delta) };
    const last = events.at(-1);
    if (!last || at - last.at > 140 || last.way !== event.way) {
      events = [event];
      // The last pixels of a run-out come far apart.
      return event.size >= 4 ? "new" : "running out";
    }
    events = [...events.filter((each) => at - each.at <= 260), event];
    const recent = events.filter((each) => at - each.at <= 70);
    const before = events.filter((each) => at - each.at > 70);
    if (event.size < 8 || before.length === 0) return "running out";
    // A run-out only ever gets weaker, by a quarter in a tenth of a second.
    if (mean(recent) > mean(before) * 1.6) return "new";
    return mean(recent) >= mean(before) * 0.95 ? "turning" : "running out";
  };
}

/** Keys that move a page, and which way. */
const KEYS: Record<string, number> = {
  PageDown: 1,
  " ": 1,
  ArrowDown: 1,
  PageUp: -1,
  ArrowUp: -1,
};

/** Whether something under the pointer scrolls by itself, that way. */
function scrollsItself(target: EventTarget | null, way: number): boolean {
  // A menu or a dialog lies over the page and holds it.
  if (document.body.hasAttribute("data-scroll-locked")) return true;
  for (
    let element = target instanceof Element ? target : null;
    element && element !== document.body;
    element = element.parentElement
  ) {
    const room = element.scrollHeight - element.clientHeight;
    if (room <= 1 || !/auto|scroll/.test(getComputedStyle(element).overflowY)) continue;
    if (way > 0 ? element.scrollTop < room - 1 : element.scrollTop > 1) return true;
  }
  return false;
}

export interface ScrollStops {
  /** Lets a page that something else has just set stand where it is. */
  still(): void;
  /** Goes to a place the visitor picked: there at the page's own pace, or through the dark where it is far. */
  visit(y: number): void;
  /** Something on the page has another size: the same stop stands where it stood. */
  refit(): void;
  dispose(): void;
}

export function createScrollStops({
  stops,
  focused = () => null,
  cover = () => undefined,
  rested = () => undefined,
  reach = () => null,
  page = window,
}: {
  /** In order down the page, none on a page scrolled freely; asked for whenever they are needed, as they move with the window and what is open. */
  stops: () => readonly Stop[];
  /** Where on the page the element that took the focus stands. */
  focused?: () => number | null;
  /** The dark over the page, 0 to 1. */
  cover?: (dark: number) => void;
  /** The page has come to rest. */
  rested?: ((y: number) => void) | undefined;
  /** How far the page may go that way for now; a travel waits there. */
  reach?: ((way: number) => number | null) | undefined;
  page?: Window;
}): ScrollStops {
  const gesture = createGestures();
  let seen = page.scrollY;
  /** Pixels a second. */
  let speed = 0;
  let glide: {
    from: number;
    to: number;
    way: number;
    start: number;
    gone: number;
    takes: number;
  } | null = null;
  /** Seconds since the last travel ended, and since the page last moved. */
  let here = DWELL;
  let stood = 0;
  /** What a hand has asked for while the page rests, and since when. */
  let next: { way: number; at: number; sure: boolean } | null = null;
  let leap: { to: number; gone: number; there: boolean } | null = null;
  /** The page is left: whatever still calls moves nothing on the next one. */
  let ended = false;
  let resting = false;
  let fingers = false;
  let grip = false;
  let tabbed = false;
  let at: { index: number; into: number } | null = null;
  let clock = 0;
  let frame = 0;
  let last = 0;

  const to = (y: number) => {
    seen = y;
    page.scrollTo({ top: y, behavior: "instant" });
    seen = page.scrollY;
  };
  const wake = () => {
    if (ended) return;
    resting = false;
    if (frame) return;
    last = performance.now();
    frame = page.requestAnimationFrame(loop);
  };

  const travel = (all: readonly Stop[], index: number, goal: number, eager: boolean) => {
    const y = page.scrollY;
    at = { index, into: goal - all[index]!.from };
    if (Math.abs(goal - y) <= 1) return false;
    const takes = travelTime(all, y, index);
    // A hand sees its page set off with the very first frame.
    const start = speed ? (speed * takes) / (goal - y) : eager ? 0.35 : 0;
    const way = Math.sign(goal - y);
    glide = { from: y, to: goal, way, start: Math.min(1.6, Math.max(-1.6, start)), gone: 0, takes };
    wake();
    return true;
  };
  /** One stop on, that way. */
  const go = (way: number) => {
    const all = stops();
    const y = page.scrollY;
    const index = stopFor(all, y + way * (glide ? 0 : NEAR), way);
    const stop = all[index];
    next = null;
    return stop ? travel(all, index, way > 0 ? stop.from : stop.to, true) : false;
  };
  /** Whether the page lies in a section longer than the window with more of it to come, that way. */
  const within = (way: number) => {
    const y = page.scrollY;
    if (glide) return undefined;
    return stops().find(
      ({ from, to: end }) =>
        end - from > 1 && (way > 0 ? y >= from - 1 && y < end - 1 : y > from + 1 && y <= end + 1),
    );
  };
  /** What a gesture does now. */
  const ask = (way: number, kind: Gesture) => {
    if (kind === "running out") return;
    if (glide) {
      if (glide.way !== way) go(way);
      // The page is slowing down already: this one is meant for what comes after.
      else if (kind === "new" && glide.gone / glide.takes > 0.6)
        next = { way, at: clock, sure: true };
    } else if (here < DWELL) next = { way, at: clock, sure: kind === "new" || next?.sure === true };
    else go(way);
  };

  /** Brings a page that was moved by something else to where it belongs. */
  const settle = () => {
    const all = stops();
    if (all.length === 0) return;
    const y = page.scrollY;
    const focus = tabbed ? focused() : null;
    tabbed = false;
    const index =
      focus === null
        ? stopFor(all, y, 0)
        : Math.max(
            0,
            all.findLastIndex(({ from }) => from <= focus + 1),
          );
    const stop = all[index]!;
    speed = 0;
    travel(all, index, Math.min(stop.to, Math.max(stop.from, y)), false);
  };

  const darken = (dt: number) => {
    if (!leap) return;
    leap.gone += dt;
    if (!leap.there) {
      cover(Math.min(1, leap.gone / DARK.down));
      if (leap.gone < DARK.down) return;
      to(leap.to);
      leap.there = true;
      leap.gone = -0.12;
      return;
    }
    const up = Math.max(0, leap.gone) / DARK.up;
    cover(Math.max(0, 1 - up));
    if (up >= 1) leap = null;
  };

  const step = (dt: number) => {
    clock += dt;
    darken(dt);
    if (glide) {
      glide.gone = Math.min(glide.takes, glide.gone + dt);
      const p = glide.gone / glide.takes;
      const y = seen;
      const goal = glide.from + (glide.to - glide.from) * dolly(p, glide.start);
      const bound = reach(glide.way);
      if (bound !== null && (goal - bound) * glide.way > 0.5) {
        glide.gone -= dt;
        speed = 0;
        if ((bound - seen) * glide.way > 0) to(bound);
        return;
      }
      to(goal);
      if (dt > 0) speed = (seen - y) / dt;
      if (p < 1) return;
      glide = null;
      speed = 0;
      here = 0;
      stood = PATIENCE;
      rested(seen);
      return;
    }
    here += dt;
    const y = page.scrollY;
    stood = Math.abs(y - seen) > 0.5 ? 0 : stood + dt;
    seen = y;
    if (here >= DWELL && next) {
      const { way, sure } = next;
      // A hand that was turning is still turning, or it has let go.
      if (sure || clock - next.at < 0.26) {
        next = null;
        if (go(way)) return;
      }
      next = null;
    }
    if (fingers || leap || stood < (grip ? GRIP : PATIENCE)) return;
    settle();
    if (!glide && here >= DWELL) {
      resting = true;
      rested(seen);
    }
  };

  function loop(now: number) {
    frame = 0;
    // A frame that came late moves the page no further than one that came in time.
    step(Math.min(0.05, (now - last) / 1000));
    last = now;
    // A travel that has just begun has asked for the next frame itself; a second chain of them could not be stopped.
    if (!resting && !frame) frame = page.requestAnimationFrame(loop);
  }

  const wheel = (event: WheelEvent) => {
    if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const lines = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? 33 : page.innerHeight;
    const delta = event.deltaY * lines;
    const way = Math.sign(delta);
    const kind = gesture(event.timeStamp || performance.now(), delta);
    if (event.defaultPrevented || scrollsItself(event.target, way) || !stops().length) return;
    const long = within(way);
    if (long) {
      // It scrolls by itself as far as the section goes; from its edge on it takes a gesture of its own. What is left
      // of the push that led here is not meant for it.
      const edge = way > 0 ? long.to : long.from;
      const past = (edge - page.scrollY) * way <= Math.abs(delta);
      if (here >= DWELL && !past) return;
      event.preventDefault();
      if (here < DWELL) return;
      to(edge);
      here = 0;
      return wake();
    }
    // At the page's own ends the browser does what it does there.
    if (!glide && (way > 0 ? page.scrollY >= stops().at(-1)!.to - 1 : page.scrollY <= 1)) return;
    event.preventDefault();
    if (!leap || leap.there) ask(way, kind);
  };
  const key = (event: KeyboardEvent) => {
    const typing = (event.target as Element | null)?.closest?.(
      "input, textarea, select, button, summary, [contenteditable]",
    );
    if (event.key === "Tab") {
      tabbed = true;
      return wake();
    }
    if (event.ctrlKey || event.altKey || event.metaKey || typing || !stops().length) return;
    if (event.key === "Home" || event.key === "End") {
      const all = stops();
      const end = event.key === "End" ? all.at(-1)!.to : 0;
      if (far(end)) jump(end);
      return;
    }
    const way = event.key === " " && event.shiftKey ? -1 : KEYS[event.key];
    if (way && !within(way)) ask(way, event.repeat ? "turning" : "new");
  };
  const press = (event: PointerEvent) => {
    grip = event.clientX >= page.document.documentElement.clientWidth;
    if (!grip) return;
    glide = null;
    next = null;
    speed = 0;
    wake();
  };
  const free = (event: PointerEvent) => {
    if (event.buttons || !grip) return;
    grip = false;
    stood = 0;
    wake();
  };
  const touch = (event: TouchEvent) => {
    fingers = event.touches.length > 0;
    glide = null;
    next = null;
    stood = 0;
    speed = 0;
    wake();
  };
  const moved = () => {
    const off = Math.abs(page.scrollY - seen);
    // A key's own scroll on the way to the stop it has asked for.
    if (glide && off > 0.5) to(seen);
    else if (leap && !leap.there && off > 0.5) to(seen);
    else if (off > 1) {
      stood = 0;
      wake();
    }
  };
  /** Another window, another zoom, a part that has grown: the same stop stands where it stood. */
  const refit = () => {
    const stop = at && stops()[at.index];
    if (ended || !stop || grip || fingers || leap) return;
    const goal = Math.min(stop.to, stop.from + at!.into);
    // A travel only aims anew.
    if (glide) glide.to = goal;
    // A page on its way by itself is left alone, and so is one that stands right: it may be about to set out.
    else if (resting && Math.abs(goal - page.scrollY) > 1) {
      speed = 0;
      to(goal);
      wake();
    }
  };
  const far = (y: number) => Math.abs(y - page.scrollY) > page.innerHeight * 1.5;
  const jump = (y: number) => {
    glide = null;
    next = null;
    speed = 0;
    leap = { to: y, gone: 0, there: false };
    wake();
  };

  const visit = (y: number) => {
    if (far(y)) return jump(y);
    const all = stops();
    const index = stopFor(all, y, 0);
    next = null;
    speed = 0;
    if (travel(all, index, y, false))
      glide!.takes =
        PAGE + FURTHER * Math.max(0, Math.abs(y - page.scrollY) / page.innerHeight - 1);
  };

  const passive = { passive: true } as const;
  page.addEventListener("wheel", wheel, { passive: false });
  page.addEventListener("keydown", key, passive);
  page.addEventListener("pointerdown", press, passive);
  page.addEventListener("pointermove", free, passive);
  page.addEventListener("pointerup", free, passive);
  for (const name of ["touchstart", "touchend", "touchcancel"] as const)
    page.addEventListener(name, touch, passive);
  page.addEventListener("scroll", moved, passive);
  page.addEventListener("resize", refit);
  wake();

  const still = () => {
    glide = null;
    next = null;
    speed = 0;
    seen = page.scrollY;
    stood = 0;
    here = 0;
    wake();
  };

  return {
    still,
    visit,
    refit,
    dispose() {
      page.cancelAnimationFrame(frame);
      ended = true;
      resting = true;
      frame = 0;
      cover(0);
      page.removeEventListener("wheel", wheel);
      page.removeEventListener("keydown", key);
      page.removeEventListener("pointerdown", press);
      page.removeEventListener("pointermove", free);
      page.removeEventListener("pointerup", free);
      for (const name of ["touchstart", "touchend", "touchcancel"] as const)
        page.removeEventListener(name, touch);
      page.removeEventListener("scroll", moved);
      page.removeEventListener("resize", refit);
    },
  };
}
