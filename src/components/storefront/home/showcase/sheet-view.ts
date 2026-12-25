import gsap from "gsap";

import type { PrintLayout } from "../data/print-facts";
import { shelf } from "../shelf";
import { roomEnds, thingOf } from "../shelf-layout";
import { artworkOf } from "../showcase-print";
import {
  areasOf,
  boxOf,
  drawSheet,
  edgeAt,
  placeUnder,
  type Sheet,
  sheetOf,
  type Showing,
  sideOf,
  type Stock,
} from "../showcase-sheet";
import type { ShelfProduct } from "./facts";
import { type Item, still } from "./printing";
import { placeLabels } from "./sheet-labels";
import { WORDS } from "./stage";
import { doInTurn, type Stretch, type Work } from "./work-queue";

/** The room round the sheet on its canvas for its shadow, in pixels. */
export const BLEED = 40;
/** How long it takes from one shape to the next, in seconds. */
const CHANGE = 0.6;
/** A name being typed is laid on the sheet once the hand has rested for so long, in milliseconds. */
const RESTS = 250;

/** What the sheet is to show. */
export interface Asked {
  product: ShelfProduct;
  layout: PrintLayout;
  frameMm: number | undefined;
  ink: string;
  name: string;
  /** All of them: the sheet ends clear of the widest that may stand in front. */
  products: readonly ShelfProduct[];
}

interface Parts {
  canvas: HTMLCanvasElement;
  /** The names at the sheet (sheet-labels.ts). */
  labels: readonly (HTMLElement | null)[];
  /** The product in front as it stands now, and to draw it again. */
  dressed: () => Item | undefined;
  redraw: () => void;
}

/** A product as its sheet needs it. Each of its prints is drawn when it is first laid on one. */
function stockOf({ look, templates }: ShelfProduct, ink: string, name: string): Stock {
  const made: Partial<Record<PrintLayout, HTMLCanvasElement>> = {};
  const print = (layout: PrintLayout) => (made[layout] ??= artworkOf(look, layout, ink, name).flat);
  return {
    look,
    side: sideOf(templates[0]?.printAreas ?? []),
    get front() {
      return print("ONE_SIDE");
    },
    get round() {
      return print("FULL_WRAP");
    },
  };
}

/** Up in the first eighth of the way, down in the last. */
const bump = (at: number) => Math.min(1, 8 * at, 8 * (1 - at));

/**
 * The front product's sheet laid flat, in the room between its name and the controls. It becomes the sheet of whatever
 * product and layout is chosen, from whatever it is at that moment; while the cup turns, the part of the sheet the cup
 * shows is lit; and an area pointed at here is turned to and picked out on the product.
 */
export function mountSheet({ canvas, labels, dressed, redraw }: Parts) {
  const words = canvas.closest<HTMLElement>("[data-copy]");
  const stage = words?.parentElement;
  const stocks = new Map<string, Stock>();
  let asked: Asked | null = null;
  let showing: Showing | null = null;
  let change: gsap.core.Tween | null = null;
  let room = { top: 0, height: 0 };
  /** What of the sheet is pointed at, and the ink and name it was last drawn with. */
  let pointed = "";
  let drawn = "";
  let frame = 0;
  let typed = 0;
  let work: Work | null = null;

  /** Where the sheet's middle is, from the corner of its room. */
  const middleOf = (sheet: Sheet) => {
    const box = boxOf(sheet);
    return { x: box.half, y: room.top + (room.height - (box.foot - box.top)) / 2 - box.top };
  };
  const paint = () => {
    if (!showing || !canvas.clientWidth) return;
    const { sheet } = showing;
    const { x, y } = middleOf(sheet);
    const cup = showing.stock.look.shape === "CUP";
    const turning = dressed();
    const along = cup ? (turning?.run?.progress() ?? 0) : 0;
    showing.facing = sheet.front + (turning?.turn ?? 0);
    showing.dim = Math.max(cup && sheet.ground === 1 ? 0.38 * showing.pickedBy : 0, bump(along));
    drawSheet(
      canvas,
      { ...showing, pickedBy: sheet.ground === 1 ? 0 : showing.pickedBy },
      {
        x: x + BLEED,
        y: y + BLEED,
        ratio: canvas.width / canvas.clientWidth,
        fine: !change && !along,
      },
    );
    placeLabels(labels, sheet, cup, { x, y });
  };
  /** One frame draws it once, whatever asked for it. */
  const ask = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      paint();
    });
  };

  /** The room there is for it: under the name, above the controls, clear of whatever may stand in front. */
  const measure = (products: readonly ShelfProduct[]) => {
    const part = (which: string) => words?.querySelector<HTMLElement>(`[data-part="${which}"]`);
    const [title, about] = [part("name"), part("about")];
    if (!words || !stage?.clientHeight || !title || !about) return null;
    const { clientWidth: width, clientHeight: height } = stage;
    const column = words.offsetWidth / WORDS;
    const things = products.map((each) => thingOf(each.look));
    const view = { width, height, left: words.offsetLeft, column };
    const free = roomEnds(things, view) - words.offsetLeft;
    const line = labels[0]?.firstElementChild?.clientHeight ?? 0;
    const top = title.offsetTop + title.offsetHeight + line * 0.6;
    const foot = about.offsetTop - line * 1.5;
    const [wide, high] = [free + 2 * BLEED, height - words.offsetTop + BLEED];
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const [across, down] = [Math.round(wide * ratio), Math.round(high * ratio)];
    if (canvas.width !== across || canvas.height !== down) {
      Object.assign(canvas, { width: across, height: down });
      Object.assign(canvas.style, { width: `${wide}px`, height: `${high}px` });
    }
    return { free, top, height: foot - top };
  };

  /** Goes to the sheet that is asked for, or, on a `jump`, is it at once. */
  const lay = (jump: boolean) => {
    const space = asked && measure(asked.products);
    if (!asked || !space) return;
    const { product, layout, frameMm, ink, name } = asked;
    const key = [product.code, ink, name].join("|");
    const stock = stocks.get(key) ?? stockOf(product, ink, name);
    stocks.set(key, stock);
    const box = boxOf(sheetOf(stock, layout, 1, frameMm));
    const long = Math.min(space.free / (2 * box.half), space.height / (box.foot - box.top));
    const target = sheetOf(stock, layout, long, frameMm);
    change?.kill();
    change = null;
    if (!showing || jump || still()) {
      room = space;
      const rest = { facing: 0, dim: 0, picked: 0, pickedBy: 0 };
      showing = { sheet: target, stock, before: null, mix: 1, ...rest };
      return ask();
    }
    const now = showing;
    const other = now.stock.look !== product.look;
    if (other) {
      // Changed again half-way: whichever of the two is seen more is the one that gives way.
      now.before = now.before && now.mix < 0.5 ? now.before : now.stock;
      now.mix = 0;
    }
    now.stock = stock;
    const [from, mixed, stood] = [{ ...now.sheet }, now.mix, room];
    const way = { at: 0 };
    const between = (a: number, b: number) => a + (b - a) * way.at;
    change = gsap.to(way, {
      at: 1,
      duration: CHANGE,
      // Another product's name may take the place the sheet is in: it leaves at once.
      ease: other ? "power4.out" : "power3.inOut",
      onUpdate: () => {
        for (const each of Object.keys(target) as (keyof Sheet)[])
          now.sheet[each] = between(from[each], target[each]);
        room = {
          top: between(stood.top, space.top),
          height: between(stood.height, space.height),
        };
        now.mix = between(mixed, 1);
        ask();
      },
      onComplete: () => {
        now.before = null;
        change = null;
        ask();
      },
    });
  };
  function* laying(print: string): Stretch {
    yield document.fonts?.ready;
    // Of another name or ink nothing is kept.
    stocks.clear();
    lay(true);
    drawn = print;
  }

  /** The graphics card has lost what was drawn, and the prints it was drawn from. */
  const again = () => {
    stocks.clear();
    lay(true);
  };
  canvas.addEventListener("contextrestored", again);

  let sized = false;
  const watcher = new ResizeObserver(() => {
    if (sized && drawn) lay(true);
    sized = true;
  });
  if (stage) watcher.observe(stage);

  /** Turns the product to a place of the sheet and picks out the area it lies in; null: nothing is pointed at. */
  const pointAt = (place: { u: number; v: number } | null) => {
    const turning = dressed();
    // A cup that is turning to show another print is left to finish.
    if (!showing || !turning || turning.run) return;
    const now = showing;
    const { sheet } = now;
    const cup = now.stock.look.shape === "CUP";
    const round = sheet.ground === 1;
    const areas = areasOf(sheet).map((each) => edgeAt(sheet, each, place?.v ?? 0.5));
    const inside = place && place.v >= sheet.top && place.v <= sheet.foot;
    const area = inside ? areas.findIndex(([from, to]) => place.u >= from && place.u <= to) : -1;
    const key = !inside || area < 0 ? "" : cup && round ? place.u.toFixed(2) : String(area);
    if (pointed === key) return;
    pointed = key;
    let turn = 0;
    const by = inside && area >= 0 ? 1 : 0;
    if (inside && by) {
      const [from, to] = areasOf(sheet)[area]!;
      now.picked = area;
      if (cup) turn = (round ? place.u : (from + to) / 2) - sheet.front;
      // On the cup the front has its middle a quarter of the way round, wherever it is on the sheet.
      const shift = cup ? 0.25 - sheet.front : 0;
      const lit = round ? { from: 0, to: 1 } : { from: from + shift, to: to + shift };
      if (lit.from !== turning.lit.from) Object.assign(turning.lit, lit, { by: 0 });
    }
    const both = () => {
      redraw();
      ask();
    };
    gsap.killTweensOf([turning, turning.lit, now]);
    if (still()) {
      turning.turn = turn;
      turning.lit.by = by;
      now.pickedBy = by;
      return both();
    }
    gsap.to(turning.lit, { by, duration: 0.15, ease: "none" });
    gsap.to(now, { pickedBy: by, duration: 0.15, ease: "none" });
    gsap.to(turning, { turn, duration: 0.5, ease: "power2.out", onUpdate: both, onComplete: both });
  };

  return {
    /** Draw it again: the product has turned. */
    ask,
    /** Another product or layout is moved to; another name or ink is there once the hand rests and nothing moves. */
    show(next: Asked) {
      asked = next;
      const print = `${next.ink}|${next.name}`;
      if (drawn === print) return lay(false);
      work?.stop();
      window.clearTimeout(typed);
      typed = window.setTimeout(
        () => {
          work = doInTurn([laying(print)], shelf.calm);
        },
        drawn ? RESTS : 0,
      );
    },
    /** Points at what lies under a place of the canvas. */
    pointUnder(x: number, y: number) {
      if (!showing) return;
      const middle = middleOf(showing.sheet);
      pointAt(placeUnder(showing.sheet, x - BLEED - middle.x, y - BLEED - middle.y));
    },
    /** Points at the middle of an area, the front where the print goes all the way round. */
    pointAtArea(index: number) {
      if (!showing) return;
      const { sheet } = showing;
      pointAt({ u: index === 0 ? sheet.front : sheet.back, v: (sheet.top + sheet.foot) / 2 });
    },
    leave: () => pointAt(null),
    dispose() {
      work?.stop();
      window.clearTimeout(typed);
      change?.kill();
      cancelAnimationFrame(frame);
      canvas.removeEventListener("contextrestored", again);
      watcher.disconnect();
    },
  };
}

export type SheetView = ReturnType<typeof mountSheet>;
