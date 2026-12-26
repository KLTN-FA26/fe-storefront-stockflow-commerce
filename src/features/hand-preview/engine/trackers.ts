import { openTracker, type Seen, type Tracker } from "./tracker";

/** The graphics card is taken even when it is a little slower: the processor has the rest of the page to serve. */
const WORTH = 1.2;
/**
 * One that seems slower than that may only have been measured while the page kept the card busy: it is tried on this many of
 * the camera's pictures, not counting the first few, where a look takes so many milliseconds more than the hand alone. One
 * that seems this many times slower is not tried.
 */
const TRIED = { first: 4, looks: 10, more: 10, hopeless: 8 } as const;
/** So often, milliseconds, a second hand is looked for while there is none. */
const NOW_AND_THEN = 240;

export type Trackers = Tracker & {
  /** Settles when the graphics card is ready for its part, or is known not to be needed. */
  settled: Promise<unknown>;
};

/**
 * Finds the hand from the first moment on. The tracker on the processor is there within half a second, but it takes nearly as
 * long for a picture as the camera takes to make one. The one on the graphics card is twice as fast and sees both hands, yet
 * needs seconds to get going the first time, in which nothing else is drawn quite smoothly: it does that while the visitor
 * still reads, and takes over between two pictures.
 *
 * Where it is of no use, another one on the processor looks for the second hand: now and then, and as often as it can while
 * there are two.
 */
export function openTrackers(folder: string): Trackers {
  const first = openTracker(folder, { delegate: "CPU", hands: 1 });
  let now = first;
  let next: Tracker | undefined;
  /** The one that is taken back when the one on trial is no better, and how long that one took for its pictures. */
  let spare: Tracker | undefined;
  const took: number[] = [];
  let tried = false;
  let second: Tracker | undefined;
  let looking = false;
  let closed = false;
  let say = () => {};
  const lost = new Promise<void>((done) => (say = done));

  const usual = first.ready.catch(() => Infinity);
  const alone = async () => {
    if (closed || (await usual) === Infinity) return;
    second = openTracker(folder, { delegate: "CPU", hands: 2 });
  };
  /** The one on the graphics card, where it may be of use; else this fails. */
  const strong = (async () => {
    // in development every page is opened, closed and opened again at once
    await Promise.resolve();
    if (closed) throw new Error("Nobody looks for hands any more");
    const one = openTracker(folder, { delegate: "GPU", hands: 2 });
    const [its, mine] = [await one.ready.catch(() => Infinity), await usual];
    if (closed || its === Infinity || its > TRIED.hopeless * mine) {
      one.close();
      throw new Error("The graphics card is no faster");
    }
    next = one;
    change(its > WORTH * mine);
    void one.lost.then(() => lose(one));
    return its;
  })();
  strong.catch(alone);

  function change(trial = tried) {
    tried = trial;
    if (!next || looking) return;
    if (tried) spare = now;
    else now.close();
    [now, next] = [next, undefined];
  }
  function back() {
    now.close();
    [now, spare] = [spare!, undefined];
    void alone();
  }
  /** After enough pictures the one on trial stays or goes. */
  async function weigh(ms: number) {
    took.push(ms);
    if (took.length < TRIED.first + TRIED.looks) return;
    const looks = took.splice(0).slice(TRIED.first);
    const middle = looks.sort((a, b) => a - b)[looks.length >> 1]!;
    const most = WORTH * (await usual) + TRIED.more;
    if (!spare) return;
    if (middle > most) return back();
    spare.close();
    spare = undefined;
  }
  /** One has stopped working: another one takes over, or is waited for, or there is none. */
  async function lose(one: Tracker) {
    if (one === spare) spare = undefined;
    if (one !== now) return;
    if (spare) return back();
    await strong.catch(() => undefined);
    if (one === now && !next) say();
  }
  void first.lost.then(() => lose(first));

  let found: Seen["beside"];
  let glancing = false;
  let glanced = -Infinity;
  let two = false;
  /** Has the second one look at this picture too, if it is its turn. */
  const glance = async (frame: VideoFrame | ImageBitmap, time: number) => {
    if (!second || glancing || (!two && Math.abs(time - glanced) < NOW_AND_THEN)) return;
    glancing = true;
    glanced = time;
    const copy = frame instanceof ImageBitmap ? await createImageBitmap(frame) : frame.clone();
    const { hands } = await second.look(copy, time);
    two = hands.length > 1;
    found = { hands, time };
    glancing = false;
  };

  return {
    settled: strong.catch(() => undefined),
    ready: Promise.any([first.ready, strong]),
    lost,
    async look(frame, time, small) {
      looking = true;
      glance(frame, time).catch(() => undefined);
      try {
        const seen = await now.look(frame, time, small);
        const beside = found;
        found = undefined;
        if (spare) void weigh(seen.took);
        return beside ? { ...seen, beside } : seen;
      } finally {
        looking = false;
        change();
      }
    },
    close() {
      closed = true;
      for (const one of [now, next, spare, second]) one?.close();
    },
  };
}
