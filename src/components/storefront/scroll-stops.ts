/**
 * The one way the public pages and the landing are scrolled (screen-stops.tsx sets it up for either). The page is in
 * motion for as long as a hand turns the wheel, and every movement starts from the speed the page has, so nothing a hand
 * does shows as a jerk: neither another notch, nor turning back, nor letting go.
 *
 * A page with stops comes to rest on a whole screen once the hand lets go. One notch is one stop, and so is a throw of
 * many within a moment; a hand that turns on goes through the stops, easing at each but never standing. Within a section
 * longer than the window the page follows the hand, with the same weight. Keys, the scrollbar and anchors keep working and end on a stop too, except
 * a link into such a section: the page stands where the link leads.
 *
 * A page that glides (`Glide`, the landing) has no stops: it goes where the wheel leads it, with weight, no faster than it
 * may at each place and never far behind the hand. It rests where that runs out, or close by where it had better.
 *
 * It knows nothing of what is shown, only where things are, and tells its exact place (`placed`): the page itself can only
 * stand on whole pixels.
 */

export interface Stop {
  /** Pixels down the page, from the top. Between `from` and `to` the page may rest anywhere: more than a window. */
  from: number;
  to: number;
}

/**
 * How a way is gone, in seconds: from rest to rest, and by a hand that keeps turning, slowly or fast. `even`: how fast it
 * goes at a stop, of its fastest. `soft`: how it comes to rest, 0.5 at one steady braking, more the softer.
 */
interface Pace {
  takes: number;
  passes: { slow: number; fast: number };
  even: number;
  soft: number;
}
const PAGE: Pace = { takes: 1.05, passes: { slow: 0.8, fast: 0.62 }, even: 0.85, soft: 0.6 };
/** A travel's cruise and its braking, in whole ways a whole time, and what of that time it takes to answer. */
const CRUISE = 1.5;
const BRAKE = 3.7;
const ANSWER = 0.13;
/** Seconds in which the page at its fastest is brought to a stand by a hand that turns back. */
const TURN = 0.07;
/** Where on its way a travel takes a new turn of the wheel for the next stop: this much of its time after it set out. */
const EARLY = 0.28;
/** Seconds a hand that turns on may pause without being taken to have let go. */
const BREATH = 0.25;
/** How closely the page follows a hand, 1/s: within a long section, and where it glides. */
const FOLLOW = 9;
const GLIDE = 7.5;
/** Pixels before its rest from which such a page brakes. */
const LAST = 40;
/** The most a long section's text goes, in pixels a second: it is there to be read. */
const READ = 1500;
/** Seconds a gliding page may be behind the hand at the most it goes: what it still runs when that has let go. */
const LEAD = 0.5;
/** Seconds without a turn of the wheel after which the hand has let go. */
const LET_GO = 0.12;
/** What an arrow key moves a gliding page by, as a notch of the wheel does. */
const LINE = 120;
/** Seconds a page moved by something else stands before it is brought to a stop, and one whose scrollbar is held. */
const PATIENCE = 0.11;
const GRIP = 1;
/** Two stops nearer than this are one, the later: the page cannot be scrolled past its end. */
const APART = 48;
/** Pixels off a stop that count as on it, for a hand; and for the page itself, which stands on whole pixels. */
const NEAR = 8;
const ON = 0.6;
/** Seconds of the dark a far jump goes through: down and up again. */
const DARK = { down: 0.22, up: 0.4 };

/** A page's stops in order, none past its `end`, which is always the last of them. */
export function stopsUpTo(end: number, stops: readonly Stop[]): Stop[] {
  return [...stops, { from: end, to: end }]
    .map((stop) => ({ ...stop, from: Math.min(end, stop.from), to: Math.min(end, stop.to) }))
    .filter((stop, index, those) => {
      const next = those[index + 1];
      return !next || next.from - stop.from >= APART;
    });
}

/** The stop nearest to a page at `y`. */
export function nearest(stops: readonly Stop[], y: number): number {
  const off = stops.map(({ from, to }) => Math.max(from - y, y - to, 0));
  return off.indexOf(Math.min(...off));
}

/** A place a travel can end at. A long section has two, with its text (`text`) after the first. */
interface Node {
  y: number;
  stop: number;
  text: boolean;
}
const nodesOf = (stops: readonly Stop[]): Node[] =>
  stops.flatMap(({ from, to }, stop): Node[] =>
    to - from > 1
      ? [
          { y: from, stop, text: true },
          { y: to, stop, text: false },
        ]
      : [{ y: from, stop, text: false }],
  );

/** What a page has that is not scrolled from stop to stop but follows the hand all the way, with weight. */
export interface Glide {
  /** The most it goes at a place, in pixels a second, however hard the wheel is thrown. */
  most(y: number): number;
  /** Where a page the hand has let go of, on its way to rest at `to`, is to rest: no nearer than `from`. */
  lands(to: number, from: number, way: number): number;
  /** Where a key that turns a whole page leads. */
  turn(y: number, way: number): number;
  /** How far the page may go that way for now; it waits there. */
  reach(way: number): number | null;
}

type Gesture = "new" | "turning" | "running out";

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
    if (event.size < 4) return "running out";
    if (before.length === 0) return event.size >= last.size ? "turning" : "running out";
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
  /** Leads a gliding page on by some pixels, as a turn of the wheel does. */
  push(delta: number): void;
  /** Goes to a place the visitor picked: there at the page's own pace, or through the dark where it is far. */
  visit(y: number): void;
  /** Something on the page has another size: the same stop stands where it stood. */
  refit(): void;
  dispose(): void;
}

/** A travel to one place. */
interface Travel {
  way: number;
  goal: number;
  /** Which node that is; null for a place a visitor picked. */
  node: number | null;
  /** The whole way it is a part of, in pixels, and how that is gone. */
  length: number;
  pace: Pace;
  /** Set out from rest, not on from the stop before; then the speed it had there. */
  fresh: boolean;
  enters: number;
  /** The hand turns on: it goes through its goal at `leaves` pixels a second. */
  on: boolean;
  leaves: number;
  since: number;
}

export function createScrollStops({
  stops,
  focused = () => null,
  cover = () => undefined,
  rested = () => undefined,
  placed = () => undefined,
  glide,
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
  /** Where exactly the page is while it is moved from here, to a fraction of a pixel; null once it is not. */
  placed?: ((y: number | null) => void) | undefined;
  /** The page follows the hand instead of going from stop to stop. */
  glide?: Glide | undefined;
  page?: Window;
}): ScrollStops {
  const gesture = createGestures();
  let nodes: Node[] = [];
  /** Where the page is, exactly, and how fast it goes, in pixels a second; and where the browser says it is. */
  let x = page.scrollY;
  let speed = 0;
  let seen = x;
  /** Something else has moved the page, the scrollbar or a finger; and which way it went last. */
  let loose = false;
  let headed = 1;
  let travel: Travel | null = null;
  /** The page follows the hand: where it glides, and through the text of a long section it came into without a rest. */
  let text: { to: number; low: number; high: number; left?: boolean } | null = null;
  /** What the wheel has done of late, for how fast it is turned. */
  let turns: { at: number; size: number }[] = [];
  let turned = 0;
  let asked = -1e9;
  /** A push that led to a long section may still be running out: that is not meant for its text. */
  let spent = false;
  /** Seconds since the page last moved. */
  let stood = 0;
  let leap: { to: number; gone: number; there: boolean; last: number } | null = null;
  /** The page is left: whatever still calls moves nothing on the next one. */
  let ended = false;
  let resting = false;
  let fingers = false;
  let grip = false;
  let tabbed = false;
  let at: { index: number; into: number } | null = null;
  /** The page stands where a link has led, on a stop or not, until a hand is on it again. */
  let picked = false;
  let frame = 0;
  let last = 0;

  const to = (y: number) => {
    x = y;
    page.scrollTo({ top: y, behavior: "instant" });
    seen = page.scrollY;
  };
  const wake = () => {
    if (ended) return;
    resting = false;
    if (frame) return;
    // The page moves with the very next frame, not only from there.
    last = -1;
    frame = page.requestAnimationFrame(loop);
  };
  const drop = () => {
    if (travel || text) placed(null);
    travel = text = null;
    speed = 0;
    turns = [];
  };

  /** A page's own pace: a shorter way, as to its foot, is gone in less time. */
  const paceOf = (length: number): Pace => {
    const share = 0.45 + 0.55 * Math.sqrt(Math.min(2, length / page.innerHeight));
    const { slow, fast } = PAGE.passes;
    const passes = { slow: slow * share, fast: fast * share };
    const least = glide ? (1.25 * length) / glide.most(x) : 0;
    return { ...PAGE, takes: Math.max(least, PAGE.takes * share), passes };
  };
  /** The way between a node and the one before it: how long it is and how it is gone. */
  const wayTo = (index: number) => {
    const { y } = nodes[index]!;
    const length = Math.max(1, y - (nodes[index - 1]?.y ?? y - page.innerHeight));
    return { length, pace: paceOf(length) };
  };
  /** How fast a turning hand goes along a way: fastest in its middle, and at its ends. */
  const turning = ({ length, pace }: Pick<Travel, "length" | "pace">) => {
    const { slow, fast } = pace.passes;
    const hand = turns.reduce((sum, { size }) => sum + size, 0) / 0.3;
    const mean = length / Math.min(slow, Math.max(fast, page.innerHeight / (1.25 * hand + 1)));
    return { top: mean / Math.sqrt(pace.even), low: mean * Math.sqrt(pace.even) };
  };

  const set = (goal: number, way: number, more: Partial<Travel> = {}) => {
    const length = Math.max(1, Math.abs(goal - x));
    if (!travel && !text) speed = way * (more.enters ?? 0);
    text = null;
    travel = {
      way,
      goal,
      node: null,
      length,
      pace: paceOf(length),
      fresh: true,
      enters: 0,
      on: false,
      leaves: 0,
      since: 0,
      ...more,
    };
    wake();
  };
  /** Sets out for a node. */
  const setOut = (index: number, way: number, more: Partial<Travel> = {}) => {
    const node = nodes[index]!;
    picked = false;
    at = { index: node.stop, into: node.y - stops()[node.stop]!.from };
    const next = index + way;
    const own = wayTo(way > 0 ? index : Math.min(nodes.length - 1, index + 1));
    const after = nodes[next] && wayTo(way > 0 ? next : index);
    const leaves = after ? Math.min(turning(own).low, turning(after).low) : 0;
    set(node.y, way, { ...own, node: index, leaves, ...more });
  };
  /** The next node that way, from where the page is. */
  const ahead = (way: number) => {
    const y = x + way * (travel ? 0 : NEAR);
    return way > 0
      ? nodes.findIndex((node) => node.y > y)
      : nodes.findLastIndex((node) => node.y < y);
  };
  const enterText = (index: number) => {
    const [low, high] = [nodes[index]!.y, nodes[index + 1]!.y];
    travel = null;
    // Goes on at the speed it has, and rests where that leads.
    text = { low, high, to: Math.min(high, Math.max(low, x + (2 * speed) / FOLLOW)) };
  };
  /** One stop on, that way, from the speed there is. */
  const go = (way: number) => {
    if (!travel) x = page.scrollY;
    nodes = nodesOf(stops());
    const index = ahead(way);
    if (index < 0) return;
    if (way < 0 && nodes[index]!.text && travel) return enterText(index);
    if (way > 0 && nodes[index - 1]?.text && travel) return enterText(index - 1);
    setOut(index, way);
  };

  /** The speed from which a travel can still come to rest at its goal, `left` pixels on. */
  const brakes = ({ length, pace }: Travel, left: number) =>
    ((BRAKE * length) / pace.takes) * (Math.max(0, left) / length) ** pace.soft;
  const cruise = (length: number, pace: Pace) => (CRUISE * length) / pace.takes;
  /** The speed a travel goes for, `left` pixels before its goal. */
  const wanted = (it: Travel, left: number) => {
    const { top } = turning(it);
    const gone = Math.min(1, Math.max(0, 1 - left / it.length));
    const swell = Math.sin(Math.PI * gone) ** 2;
    let most = it.fresh && !it.on ? cruise(it.length, it.pace) : top;
    if (!it.fresh && gone < 0.5) most = it.enters + (top - it.enters) * swell;
    if (it.on && gone >= 0.5) most = it.leaves + (top - it.leaves) * swell;
    if (it.on) return most;
    return (most ** -4 + (brakes(it, left) + 1e-3) ** -4) ** -0.25;
  };

  /** Whether a travel is about to brake. */
  const late = (it: Travel) =>
    brakes(it, (it.goal - x) * it.way) < 1.4 * cruise(it.length, it.pace);
  const goOn = (it: Travel) => {
    if (it.node !== null && nodes[it.node + it.way]) it.on = true;
  };
  /** What a turn of the wheel or a key does now. */
  const ask = (way: number, kind: Gesture) => {
    if (kind === "running out") return;
    spent = false;
    asked = performance.now();
    if (!travel || travel.way !== way) return go(way);
    // Until then it is one throw with what set the page off.
    if (late(travel) || (kind === "new" && travel.since > EARLY * travel.pace.takes)) goOn(travel);
  };
  /** A hand on the wheel in the text it was led into. */
  const read = (delta: number, way: number, kind: Gesture) => {
    if (!text) return;
    const goal = text.to + delta;
    if (goal > text.low && goal < text.high) text.to = goal;
    else leave(way, kind);
    wake();
  };
  /** Out of a long section's text to its edge, and on from there with a hand that turns on. */
  const leave = (way: number, kind: Gesture) => {
    const enters = Math.max(0, speed * way);
    nodes = nodesOf(stops());
    const index =
      way > 0 ? nodes.findIndex(({ y }) => y > x + ON) : nodes.findLastIndex(({ y }) => y < x - ON);
    if (index < 0) return;
    const length = page.innerHeight;
    setOut(index, way, { length, pace: paceOf(length), enters, fresh: false });
    // A notch of its own only brings it to the edge.
    if (kind === "turning") ask(way, kind);
  };

  /** Moves the place a gliding page is on its way to. */
  const pull = (delta: number) => {
    if (Math.abs(delta) <= ON) return;
    if (!travel && !text) {
      x = page.scrollY;
      speed = 0;
    }
    const high = page.document.documentElement.scrollHeight - page.innerHeight;
    // A hand that turns back leaves nothing of what it had asked for before.
    const from = text && (text.to - x) * delta > 0 ? text.to : x;
    travel = null;
    text = { low: 0, high, to: Math.min(high, Math.max(0, from + delta)) };
    wake();
  };

  /** As near to a place as a gliding page can go for now, that way. */
  const asNear = (goal: number, way: number) => {
    const bound = glide?.reach(way) ?? null;
    return bound !== null && (goal - bound) * way > 0 ? bound : goal;
  };

  /** Whether the page lies in a section longer than the window with more of it to come, that way. */
  const within = (way: number) => {
    const y = page.scrollY;
    if (travel) return undefined;
    return stops().find(
      ({ from, to: end }) =>
        end - from > 1 && (way > 0 ? y >= from - 1 && y < end - 1 : y > from + 1 && y <= end + 1),
    );
  };

  /** Brings a page that was moved by something else to where it belongs; false while the way there is not ready. */
  const settle = (): boolean => {
    const all = stops();
    const y = page.scrollY;
    const focus = tabbed ? focused() : null;
    tabbed = false;
    if (all.length === 0) {
      // The browser may have left it under the header.
      if (focus !== null && focus < y) visit(Math.max(0, focus - LINE));
      // Left by the scrollbar or a finger it goes on to where it had better rest, as after the wheel.
      else if (glide && loose && !picked) {
        const goal = glide.lands(y, y, headed);
        if (asNear(goal, Math.sign(goal - y)) !== goal) return false;
        pull(goal - y);
      }
      loose = false;
      return true;
    }
    // It was moved because something above it has grown: what the visitor picked still stands where it did.
    if (picked && focus === null) return true;
    picked = false;
    const index =
      focus === null
        ? nearest(all, y)
        : Math.max(
            0,
            all.findLastIndex(({ from }) => from <= focus + 1),
          );
    const stop = all[index]!;
    const goal = Math.min(stop.to, Math.max(stop.from, y));
    at = { index, into: goal - stop.from };
    if (Math.abs(goal - y) <= ON) return true;
    x = y;
    nodes = nodesOf(all);
    const node = nodes.findIndex((each) => each.y === goal);
    setOut(node, Math.sign(goal - y));
    return true;
  };

  /** By the clock, not by frames: what is painted where it leads may take its time, and a hidden page has none. */
  const darken = (now: number) => {
    if (!leap) return;
    leap.gone += Math.max(0, now - leap.last) / 1000;
    leap.last = now;
    if (!leap.there) {
      cover(Math.min(1, leap.gone / DARK.down));
      if (leap.gone < DARK.down) return;
      to(leap.to);
      leap.there = true;
      // A moment for what stands there to be painted.
      leap.gone = -0.08;
      return;
    }
    const up = Math.max(0, leap.gone) / DARK.up;
    cover(Math.max(0, 1 - up));
    if (up >= 1) leap = null;
  };

  /** What of a change in speed comes in a moment: at once, but a page that turns round is never flung. */
  const towards = (change: number, answer: number, fastest: number, dt: number) =>
    Math.sign(change) *
    Math.min(Math.abs(change) * (1 - Math.exp(-dt / answer)), (fastest * dt) / TURN);
  /** Moves on by a moment, at no more than `most`; false once the page is at rest. */
  const advance = (dt: number, most: number) => {
    if (text) {
      const close = glide ? GLIDE : FOLLOW;
      const left = text.to - x;
      // The last bit is braked, or it would creep in pixel by pixel.
      const far = Math.max(Math.abs(left), Math.sqrt(Math.abs(left) * LAST));
      const want = most * Math.tanh((close * far) / 2 / most) * Math.sign(left);
      speed += towards(want - speed, 1 / (2 * close), most, dt);
      if (Math.abs(left) < LAST && speed * left > 0)
        speed = Math.sign(left) * Math.min(Math.abs(speed), Math.abs(want));
      x += speed * dt;
      if ((text.to - x) * left > 0 && Math.abs(text.to - x) > 0.1) return true;
      x = text.to;
      return false;
    }
    if (!travel) return false;
    const { way, goal } = travel;
    travel.since += dt;
    // A hand that led it through the last stop goes on with short rests of its own.
    if (!travel.fresh && !travel.on && performance.now() - asked < BREATH * 1000 && late(travel))
      goOn(travel);
    const left = (goal - x) * way;
    const want = wanted(travel, left);
    let now = speed * way;
    now += towards(want - now, ANSWER * travel.pace.takes, cruise(travel.length, travel.pace), dt);
    if (!travel.on) now = Math.min(now, brakes(travel, left));
    speed = now * way;
    x += speed * dt;
    if ((goal - x) * way > 0.1) return true;
    if (!travel.on) {
      x = goal;
      return false;
    }
    const passed = travel.node!;
    const next = passed + way;
    const above = Math.min(passed, next);
    if (nodes[above]!.text) enterText(above);
    else setOut(next, way, { fresh: false, enters: now });
    return true;
  };

  const step = (dt: number) => {
    darken(performance.now());
    if (travel || text) {
      let most = 1e5;
      if (glide) {
        most = glide.most(x);
        const goal = travel?.goal ?? text!.to;
        const way = Math.sign(goal - x);
        const near = asNear(goal, way);
        if (near !== goal) {
          travel = null;
          text = { low: 0, high: near, to: near };
        }
        // Only while a hand turns: where it has sent the page it goes, at the pace of the places it comes through.
        if (text && !text.left) {
          // As far as it can go for now may lie behind it: that is no way on.
          text.to = x + way * Math.min(LEAD * most, Math.max(0, (text.to - x) * way));
          if (performance.now() - turned > LET_GO * 1000) {
            text.left = true;
            text.to = asNear(glide.lands(text.to, x + (2 * speed) / GLIDE, way), way);
          }
        }
      }
      // However hard the wheel was thrown, the text stops soon after the hand does.
      if (text && !glide) {
        most = READ;
        text.to = x + Math.max(-LEAD * most, Math.min(LEAD * most, text.to - x));
      }
      let moves = true;
      for (let left = dt; left > 1e-6 && moves; left -= 0.002)
        moves = advance(Math.min(0.002, left), most);
      to(x);
      stood = 0;
      if (moves) return placed(x);
      drop();
      spent = true;
      stood = PATIENCE;
      rested(seen);
      return;
    }
    const y = page.scrollY;
    if (Math.abs(y - seen) > ON) headed = Math.sign(y - seen);
    // How fast the browser itself scrolls, for a hand that is about to leave a long section.
    if (dt > 0) speed += ((y - seen) / dt - speed) * 0.5;
    stood = Math.abs(y - seen) > 0.5 ? 0 : stood + dt;
    seen = x = y;
    if (fingers || leap || stood < (grip ? GRIP : PATIENCE)) return;
    speed = 0;
    if (!settle()) return;
    if (!travel && !text) {
      resting = true;
      rested(seen);
    }
  };

  function loop(now: number) {
    frame = 0;
    // A frame that came late moves the page no further than one that came in time.
    step(last < 0 ? 0.01 : Math.min(0.05, Math.max(0, now - last) / 1000));
    last = now;
    // A travel that has just begun has asked for the next frame itself; a second chain of them could not be stopped.
    if (!resting && !frame) frame = page.requestAnimationFrame(loop);
  }

  const wheel = (event: WheelEvent) => {
    if (event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const lines = event.deltaMode === 0 ? 1 : event.deltaMode === 1 ? 33 : page.innerHeight;
    const delta = event.deltaY * lines;
    const way = Math.sign(delta);
    const now = event.timeStamp || performance.now();
    const kind = gesture(now, delta);
    if (now - turned > 140) spent = false;
    turned = now;
    if (event.defaultPrevented || scrollsItself(event.target, way)) return;
    if (!glide && !stops().length) return;
    picked = false;
    turns = [...turns.filter((turn) => now - turn.at < 300), { at: now, size: Math.abs(delta) }];
    if (glide) {
      const { scrollHeight } = page.document.documentElement;
      const end = way > 0 ? page.scrollY >= scrollHeight - page.innerHeight - 1 : page.scrollY <= 0;
      if (end && !travel && !text) return;
      event.preventDefault();
      if (!leap || leap.there) pull(delta);
      return;
    }
    if (text) {
      event.preventDefault();
      return read(delta, way, kind);
    }
    const long = within(way);
    if (long) {
      if (spent && kind === "running out") return event.preventDefault();
      spent = false;
      // Its text is moved from here too, or it would jump by notches between screens that glide.
      event.preventDefault();
      x = page.scrollY;
      text = { low: long.from, high: long.to, to: x };
      return read(delta, way, kind);
    }
    // At the page's own ends the browser does what it does there.
    if (!travel && (way > 0 ? page.scrollY >= stops().at(-1)!.to - 1 : page.scrollY <= 1)) return;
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
    if (event.ctrlKey || event.altKey || event.metaKey || typing) return;
    // An open menu or a dialog has taken the key for itself.
    if (event.defaultPrevented || page.document.body.hasAttribute("data-scroll-locked")) return;
    if (!glide && !stops().length) return;
    if (event.key === "Home" || event.key === "End") {
      const foot = page.document.documentElement.scrollHeight - page.innerHeight;
      const end = event.key === "End" ? foot : 0;
      if (!far(end)) return;
      event.preventDefault();
      jump(end);
      return;
    }
    const way = event.key === " " && event.shiftKey ? -1 : KEYS[event.key];
    if (way) picked = false;
    if (!way || within(way)) return;
    if (glide) {
      event.preventDefault();
      turned = performance.now();
      if (event.key.startsWith("Arrow")) return pull(way * LINE);
      if (event.repeat) return pull((way * page.innerHeight) / 2);
      if (!travel) x = page.scrollY;
      const goal = glide.turn(x, way);
      if ((goal - x) * way > ON) set(goal, way);
      return;
    }
    // The browser's own step would be a second hand on the page.
    event.preventDefault();
    ask(way, event.repeat ? "turning" : "new");
  };
  const press = (event: PointerEvent) => {
    grip = event.clientX >= page.document.documentElement.clientWidth;
    if (!grip) return;
    picked = false;
    drop();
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
    picked = false;
    drop();
    stood = 0;
    wake();
  };
  const moved = () => {
    const off = Math.abs(page.scrollY - seen);
    // What the browser had left to scroll of a long section's text.
    if ((travel || text || (leap && !leap.there)) && off > 0.5) to(x);
    else if (off > 1) {
      stood = 0;
      loose = true;
      wake();
    }
  };
  /** Another window, another zoom, a part that has grown: the same stop stands where it stood. */
  const refit = () => {
    const stop = at && stops()[at.index];
    if (ended || !stop || grip || fingers || leap || text) return;
    const own = stop.from + at!.into;
    const goal = picked ? own : Math.min(stop.to, own);
    // A travel only aims anew.
    if (travel) {
      nodes = nodesOf(stops());
      travel.goal = goal;
    }
    // A page on its way by itself is left alone, and so is one that stands right: it may be about to set out.
    else if (resting && !picked && Math.abs(goal - page.scrollY) > ON) {
      to(goal);
      wake();
    }
  };
  const far = (y: number) => Math.abs(y - page.scrollY) > page.innerHeight * 1.5;
  const jump = (y: number) => {
    drop();
    leap = { to: y, gone: 0, there: false, last: performance.now() };
    wake();
  };

  const visit = (y: number) => {
    picked = true;
    const all = stops();
    const index = all.findLastIndex(({ from }) => from <= y + 1);
    at = index < 0 ? null : { index, into: y - all[index]!.from };
    if (far(y)) return jump(y);
    drop();
    x = page.scrollY;
    if (Math.abs(y - x) > ON) set(Math.round(y), Math.sign(y - x));
  };

  const passive = { passive: true } as const;
  page.addEventListener("wheel", wheel, { passive: false });
  page.addEventListener("keydown", key);
  page.addEventListener("pointerdown", press, passive);
  page.addEventListener("pointermove", free, passive);
  page.addEventListener("pointerup", free, passive);
  for (const name of ["touchstart", "touchend", "touchcancel"] as const)
    page.addEventListener(name, touch, passive);
  page.addEventListener("scroll", moved, passive);
  page.addEventListener("resize", refit);
  wake();

  const still = () => {
    drop();
    seen = x = page.scrollY;
    picked = true;
    at = null;
    stood = 0;
    wake();
  };

  return {
    still,
    push(delta) {
      picked = false;
      turned = performance.now();
      pull(delta);
    },
    visit,
    refit,
    dispose() {
      page.cancelAnimationFrame(frame);
      ended = true;
      resting = true;
      frame = 0;
      drop();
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
