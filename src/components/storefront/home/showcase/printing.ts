import gsap from "gsap";

import type { ProductRenderer } from "../../content/product-gl/renderer";
import { surface } from "../../content/product-gl/surface";
import { LANDING_ASSETS } from "../data/landing-assets";
import type { PrintLayout } from "../data/print-facts";
import { shelf } from "../shelf";
import { PICTURE } from "../showcase-print";
import { dress, type Dressed, fetchPhoto, intact, paint, sendPrint, TALL } from "./painter";
import { doInTurn, type Stretch, type Work } from "./work-queue";

/** Whether the visitor asked for no movement. */
export const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Out in the row the products stand in less light than in front. */
const DUSK = 0.2;

/** A product on the stage: what it is drawn from, and the two pictures of it, for its home and for the front. */
export interface Item extends Dressed {
  small: HTMLCanvasElement;
  large: HTMLCanvasElement;
  /** The large one is drawn; until it is the small one stands for it. */
  whole: boolean;
  /** How far it is on its way from its home (0) to the front (1). */
  out: number;
  /** Its turning to another print. */
  run: gsap.core.Animation | null;
}

export interface Wanted {
  ink: string;
  name: string;
  layouts: readonly PrintLayout[];
}

interface Stand {
  chosen: () => number;
  /** How wide its picture is on the page, at home and in front; null before the ground is laid out. */
  widths: (index: number) => { home: number; front: number } | null;
  /** The one in front has turned a little. */
  turned: () => void;
  /** All of them are there; and whenever the one in front has come to another print. */
  dressed: () => void;
}

/** Gives the products what they are to wear: all of them in turn, or the one in front another layout as it stands. */
export function printing(items: readonly Item[], { chosen, widths, turned, dressed }: Stand) {
  let wanted: Wanted | null = null;
  let work: Work | null = null;
  let begun = false;
  let typed = 0;
  /** What each of them wears. */
  const worn = new Map<Item, string>();
  const keyOf = (index: number) =>
    wanted ? [index, wanted.layouts[index], wanted.ink, wanted.name].join("|") : "";

  /** The surface that has gone: everybody's textures went with it, and they are printed anew, once. */
  let lost: ProductRenderer | null = null;
  const gone = (item: Item) => {
    const by = item.made?.by;
    if (!by?.lost) return false;
    item.whole = false;
    if (by !== lost) {
      lost = by;
      printAll(false);
    }
    return true;
  };

  // ---- drawing
  const sized = (on: HTMLCanvasElement, wide: number) => {
    const across = Math.max(1, Math.round(wide * Math.min(2, window.devicePixelRatio || 1)));
    if (on.width === across) return;
    on.width = across;
    on.height = Math.round(across * TALL);
  };
  const drawLarge = (index: number) => {
    const item = items[index]!;
    const wide = widths(index)?.front;
    if (!item.art || !wide || gone(item)) return;
    sized(item.large, Math.min(wide, PICTURE.width));
    paint(item.large, item, wide);
    item.whole = true;
  };
  const drawSmall = (index: number) => {
    const item = items[index]!;
    const wide = widths(index)?.home;
    if (!item.art || !wide || gone(item)) return;
    sized(item.small, wide);
    paint(item.small, item, wide, DUSK);
  };
  /** Both pictures of it, the large one only where it is seen: whoever is chosen gets it then. */
  const draw = (index: number) => {
    drawSmall(index);
    if (items[index]!.out > 0 || index === chosen()) drawLarge(index);
  };

  /** Ends a turning where it was going. */
  const settle = (item: Item) => {
    item.run?.kill();
    item.run = null;
    gsap.killTweensOf(item.lit);
    item.lit.by = 0;
    if (item.next && item.made) {
      item.made.by.free(item.made.art);
      item.made.art = item.next.art;
    }
    item.next = null;
    item.turn = 0;
  };
  const putOn = (index: number) => {
    const { ink, name, layouts } = wanted!;
    dress(items[index]!, layouts[index]!, ink, name);
    worn.set(items[index]!, keyOf(index));
  };

  // ---- all of them, the front one first
  const photographOf = (index: number) =>
    fetchPhoto(LANDING_ASSETS[items[index]!.look.picture].src);
  function* print(index: number, photograph?: Promise<ImageBitmap>): Stretch {
    const item = items[index]!;
    const got: { photo?: ImageBitmap; gl?: ProductRenderer | null } = {};
    const coming = photograph ?? (intact(item) ? null : photographOf(index));
    if (coming) yield coming.then((photo) => (got.photo = photo));
    settle(item);
    putOn(index);
    // Whoever asks the graphics card for something waits for what it was given before: it has a moment for the print.
    yield;
    yield surface("WET").then((gl) => (got.gl = gl));
    if (got.gl) sendPrint(got.gl, item, got.photo);
    else if (got.photo) Object.assign(item, { made: null, photo: got.photo });
    yield;
    drawSmall(index);
    yield;
    if (item.out > 0 || index === chosen()) drawLarge(index);
  }
  const printAll = (photographs: boolean) => {
    work?.stop();
    if (!wanted?.ink) return;
    const front = chosen();
    const order = [front, ...items.map((_, index) => index).filter((index) => index !== front)];
    const all = order.map((index) => {
      // They set out together, and each is waited for in its turn: only then does it matter that one does not come.
      const photograph = photographs ? photographOf(index) : undefined;
      photograph?.catch(() => null);
      return print(index, photograph);
    });
    work = doInTurn(all, shelf.calm, () => {
      shelf.stand();
      dressed();
    });
  };

  /** A cup takes the print of another layout as it turns round once, a bag as it stands. */
  const change = (index: number) => {
    const item = items[index]!;
    if (!wanted || !item.art || gone(item)) return;
    // Asked for while it still turns: it hurries round, and then turns to that.
    if (item.run) return void item.run.timeScale(4);
    if (worn.get(item) === keyOf(index)) return;
    const turnsAt = item.turn;
    gsap.killTweensOf([item, item.lit], "turn,by");
    item.lit.by = 0;
    putOn(index);
    const done = () => {
      settle(item);
      draw(index);
      turned();
      if (worn.get(item) !== keyOf(index)) change(index);
      else dressed();
    };
    const { made } = item;
    if (!made || still() || index !== chosen()) {
      if (made) sendPrint(made.by, item);
      return done();
    }
    // The new print begins just past the edge the lens can see, so it comes round whole and its start goes by once.
    const cup = item.look.shape === "CUP";
    const from = turnsAt + 0.5;
    const next = { art: made.by.texture(item.art!.flat, cup), from: cup ? from : 1e6, show: 0 };
    Object.assign(item, { next, turn: turnsAt });
    const step = () => {
      drawLarge(index);
      turned();
    };
    if (!cup) {
      const taking = { duration: 0.45, ease: "none", onUpdate: step, onComplete: done };
      item.run = gsap.to(next, { show: 1, ...taking });
      return;
    }
    const round = gsap.timeline({ onUpdate: step, onComplete: done });
    // Two printed sides are both shown: the back first, for a moment.
    const back = Math.ceil(from - 0.5) + 0.5;
    if (wanted.layouts[index] === "TWO_SIDES")
      round
        .to(item, { turn: back, duration: 1.05, ease: "power2.inOut" })
        .to(item, { turn: back + 0.5, duration: 1.05, ease: "power2.inOut" }, "+=0.5");
    else round.to(item, { turn: Math.ceil(from), duration: 2, ease: "power2.inOut" });
    item.run = round;
  };

  return {
    draw,
    drawLarge,
    /** Prints them for the first time: they come near, or the journey stands still for them. */
    begin() {
      if (begun) return;
      begun = true;
      printAll(true);
    },
    /** The graphics card has lost what was drawn: all of it anew, from new textures where those are gone too. */
    again: () => printAll(false),
    /** What they are to wear; a name being typed is printed once the hand rests. */
    wear(next: Wanted) {
      const before = wanted;
      wanted = next;
      if (!begun || !next.ink) return;
      if (before && before.ink === next.ink && before.name === next.name)
        return items.forEach((_, index) => change(index));
      window.clearTimeout(typed);
      typed = window.setTimeout(() => printAll(!before?.ink), before?.ink ? 250 : 0);
    },
    keyOf,
    /** What it wears, once that is what is wanted. */
    wornBy(index: number): readonly [PrintLayout, string, string] | null {
      if (!wanted || worn.get(items[index]!) !== keyOf(index)) return null;
      return [wanted.layouts[index]!, wanted.ink, wanted.name];
    },
    dispose() {
      work?.stop();
      window.clearTimeout(typed);
      for (const item of items) {
        item.run?.kill();
        gsap.killTweensOf([item, item.lit]);
        const { made } = item;
        if (made) made.by.free(made.photo, made.art);
        item.photo?.close();
      }
    },
  };
}
