import type { Part } from "../../content/product-gl/renderer";
import type { PrintLayout } from "../data/print-facts";
import type { Body } from "../shelf-layout";
import { flatInk, type Spot } from "./flat-ink";
import { type Dressed, HIGH, paintClose, type Plate } from "./painter";
import { nearestOf, seenFrom } from "./passage";
import { doInTurn, type Stretch, type Work } from "./work-queue";

/** All of it is drawn this many times as large as it stands in front, up to so many pixels across. */
const WHOLE = { times: 2.6, most: 2600 } as const;
/**
 * From this near on the window looks at a part of it, which is drawn so many times finer than the window at that
 * moment, up to so many pixels.
 */
const PART = { from: 2.9, finer: 2, most: 8e6 } as const;
/** The part comes over the whole while the lens gets this much nearer. */
const TAKES = 1.25;

/** What the camera sees on its way in. */
export interface Sight {
  each: Dressed;
  worn: readonly [PrintLayout, string, string];
  /** What its picture covers where it stands in front, in pixels of the stage. */
  at: Body;
  view: { width: number; height: number };
}

/** The part of the picture the lens sees from `PART.from` on, and how large it is drawn. */
function partOf(spot: Spot, at: Body, view: Sight["view"], dots: number): Omit<Plate, "on"> {
  const from = { x: at.left + spot.x * at.width, y: at.top + spot.y * at.width * HIGH };
  const seen = seenFrom(
    PART.from * 0.98,
    from,
    nearestOf("deep", spot.wide * at.width, view),
    view,
  );
  const wide = Math.min(
    PART.finer * dots * view.width,
    Math.sqrt((PART.most * view.width) / view.height),
  );
  return {
    across: (wide * at.width) / seen.width,
    cut: {
      x: (seen.left - at.left) / at.width,
      y: (seen.top - at.top) / at.height,
      width: seen.width / at.width,
      height: seen.height / at.height,
    },
  };
}

const share = (value: number) => `${(100 * value).toFixed(4)}%`;
const lay = (on: HTMLCanvasElement, { x, y, width, height }: Part) =>
  Object.assign(on.style, {
    left: share(x),
    top: share(y),
    width: share(width),
    height: share(height),
  });

/**
 * The pictures the camera goes into when it leaves the products: the one in front once more, large, and the part of it
 * that the camera closes on, finer still, so that nothing it passes turns soft. They are made in pieces while
 * everything stands; afterwards they are only shown and moved.
 */
export function closeUp(calm: () => boolean) {
  const [whole, part] = [document.createElement("canvas"), document.createElement("canvas")];
  let work: Work | null = null;
  let key = "";
  let spot: Spot | null = null;

  function* making(box: HTMLElement, { each, worn, at, view }: Sight): Stretch {
    if (!each.art) return;
    spot = yield* flatInk(each.look, each.art.flat, worn[1], view.width / view.height);
    if (!spot) return;
    const dots = Math.min(2, window.devicePixelRatio || 1);
    const near = partOf(spot, at, view, dots);
    lay(part, near.cut!);
    yield;
    yield* paintClose(each, worn, [
      { on: whole, across: Math.min(WHOLE.most, WHOLE.times * dots * at.width) },
      { on: part, ...near },
    ]);
    box.append(whole, part);
  }
  const drop = () => {
    work?.stop();
    work = null;
    key = "";
  };
  return {
    /** Whether the pictures of just this are there. */
    ready: (asked: string) => key !== "" && key === asked,
    /** Where it goes to. */
    spot: () => spot,
    drop,
    /** Makes them for `asked` and lays them in the product's box; tells when they are there. */
    make(asked: string, box: HTMLElement, sight: Sight, done: () => void) {
      if (key === asked) return;
      drop();
      if (!sight.each.made) return;
      const made = () => {
        if (!spot || sight.each.made?.by.lost) return;
        key = asked;
        done();
      };
      work = doInTurn([making(box, sight)], calm, made, Infinity);
    },
    /** Shows what the lens sees when it is `scale` in; none of it at 0. */
    show(scale: number) {
      const over = Math.min(1, Math.max(0, (scale / PART.from - 1) / (TAKES - 1)));
      whole.style.visibility = scale > 0 && over < 1 ? "" : "hidden";
      part.style.visibility = over > 0 ? "" : "hidden";
      part.style.opacity = String(over);
    },
  };
}
