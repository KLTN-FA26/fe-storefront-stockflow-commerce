import { artwork, Goods, idle, keyOf, photograph } from "./goods";
import { surface } from "./surface";

import type { Place } from "./place";

/** After the last key, in milliseconds: before that somebody is still typing. */
export const PAUSE = 250;
/** By then the products page has opened (products/shelf.module.css). */
const OPENING = 2200;
/** A page that has not scrolled for this long rests. */
const CALM = 160;

/** The places of the page that show a product, in its order. */
const places = new Set<Place>();
let goods: Goods | null = null;
/** Nothing is printed before this moment. */
let due = 0;
let scrolled = -Infinity;
let working = false;

const onScroll = () => {
  scrolled = performance.now();
};
const wait = (ms: number) => new Promise<void>((then) => setTimeout(then, ms));
const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The next one that does not wear what it is to wear, those in sight first. */
function next(but?: Place): Place | undefined {
  const all = [...places].filter(
    (place) =>
      place !== but && place.open && place.worn !== keyOf(place.product.code, place.wanted),
  );
  return all.find(({ seen }) => seen) ?? all[0];
}

/**
 * What everything is drawn from, on the surface there is now, once it can draw this one: a driver that starts anew takes
 * the last surface away.
 */
async function supplies({ product }: Place): Promise<Goods | null> {
  const gl = await (product.dent > 0 ? surface("DENTED") : surface());
  if (!gl) return null;
  if (goods?.gl !== gl) goods = new Goods(gl);
  return goods;
}

/**
 * Brings a place one step on: in sight it first shows what the visitor has before them already, and is then printed
 * before their eyes; out of sight it simply wears the new print.
 */
async function serve(place: Place) {
  const { code, src, under } = place.product;
  const all = await supplies(place);
  if (!all) {
    const { wanted } = place;
    if (!wanted) return void (place.open = false);
    const [photo, art] = [await photograph(src), await artwork(code, wanted)];
    return place.paint(photo, art, keyOf(code, wanted));
  }
  for (const { open, product } of places)
    if (open) all.photo(product.code, product.src).catch(() => undefined);
  const drawn = place.worn !== null;
  const print = !drawn && place.seen && !isStill() ? under : place.wanted;
  const [photo, art] = [await all.photo(code, src), await all.print(code, print)];
  if (!drawn || !place.seen || isStill()) {
    if (!drawn) await place.opened();
    await idle();
    if (!places.has(place)) return;
    return place.wear({ by: all.gl, photo, art }, keyOf(code, print));
  }
  if (performance.now() < due || !places.has(place)) return;
  // The next print is drawn while this one goes on, in what is left of the frames.
  const after = next(place);
  if (after?.worn) all.print(after.product.code, after.wanted).catch(() => undefined);
  await place.print(art, keyOf(code, print));
}

async function work() {
  // By then every place has been told whether it is in sight.
  await idle();
  for (let place = next(); place; place = next()) {
    const rest = Math.max(due, scrolled + CALM) - performance.now();
    if (rest > 0) await wait(rest);
    // What cannot be had leaves the picture as it is, and the others are not held up by it.
    else await serve(place).catch(() => void (place.open = false));
  }
  goods?.keep(new Set([...places].flatMap(({ worn }) => worn ?? [])));
}

/** Has what does not wear its print printed, one after another in the page's order, from `pause` milliseconds on. */
export function ask(pause = 0) {
  due = performance.now() + pause;
  if (working) return;
  working = true;
  void work().finally(() => {
    working = false;
  });
}

/**
 * Builds the program while the page still stands at its top, once its opening is over: the first print and the first
 * turn do not wait for it, and nothing of it falls into a scroll.
 */
export function warm(): () => void {
  const timer = setTimeout(() => {
    if (window.scrollY === 0) void idle().then(() => surface());
  }, OPENING);
  return () => clearTimeout(timer);
}

/** Somebody is about to try a print: what stands in sight is made ready for it. */
export function makeReady() {
  for (const place of places) if (place.seen) place.open = true;
  ask();
}

/** From here on the place is served; what it returns takes it out again. */
export function enter(place: Place): () => void {
  if (places.size === 0) window.addEventListener("scroll", onScroll, { passive: true });
  places.add(place);
  return () => {
    places.delete(place);
    place.close();
    if (places.size > 0) return;
    window.removeEventListener("scroll", onScroll);
    goods?.free();
    goods = null;
  };
}
