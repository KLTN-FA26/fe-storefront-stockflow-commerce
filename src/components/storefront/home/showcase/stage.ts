import gsap from "gsap";

import type { ProductCode } from "@/content/pages/products";

import type { ProductLook } from "../data/product-looks";
import { shelf } from "../shelf";
import {
  between,
  type Body,
  bodyOf,
  type Home,
  homesOf,
  inFront,
  type Standing,
  thingOf,
  WALK,
} from "../shelf-layout";
import { closeUp } from "./close-up";
import { bare, HIGH, TALL } from "./painter";
import { evened, lensAt, nearestOf, seen, type Way } from "./passage";
import { type Item, printing, still, type Wanted } from "./printing";

/** The words take this much of the page's column (product-showcase.module.css). */
export const WORDS = 0.27;
/** Over the first of its way a product's small picture gives way to the large one. */
const TAKES = 0.12;
/** The background comes nearer too, by less, as it is further off. */
const BEHIND = 0.35;
/** So little of the camera's way down is left that nothing is seen to move any more. */
const STANDS = 0.004;
/** Where the camera goes when it only takes a step: the middle of the product's picture. */
const MIDDLE = { x: 0.5, y: 0.5 } as const;

export interface Shown {
  code: ProductCode;
  look: ProductLook;
}
/** What a product covers of the stage where it is at home, and when it stands in front. */
export interface Bodies {
  home: Body;
  front: Body;
}
interface Parts {
  /** The section, the layer the products are drawn in, and the field of ink over it all. */
  host: HTMLElement;
  goods: HTMLElement;
  field: HTMLElement;
  /** Everything that is read or pressed, and what the one in front costs; they leave as one. */
  side: HTMLElement;
  cost: HTMLElement;
  /** The box of words, by which the page's column is measured. */
  words: HTMLElement;
  /** The ground has been laid out anew: what each product covers at home and in front. */
  laid: (bodies: readonly Bodies[]) => void;
  /** The product in front has turned. */
  turned: () => void;
}

const canvasIn = (box: HTMLElement) => box.appendChild(document.createElement("canvas"));
const show = (element: HTMLElement, visible: boolean) => {
  const value = visible ? "" : "hidden";
  if (element.style.visibility !== value) element.style.visibility = value;
};

/**
 * The products on their ground: walks them to the front and back, and at the end takes the camera into the ink of the
 * one in front. All of it is transforms of pictures drawn beforehand (printing.ts, close-up.ts).
 */
export function mountStage(products: readonly Shown[], parts: Parts, first = 0) {
  const { host, goods, field, side, cost, words } = parts;
  const things = products.map((each) => thingOf(each.look));
  const boxes = products.map(() => goods.appendChild(document.createElement("div")));
  const items: Item[] = products.map(({ code, look }, index) => ({
    ...bare(code, look),
    small: canvasIn(boxes[index]!),
    large: canvasIn(boxes[index]!),
    whole: false,
    out: index === first ? 1 : 0,
    run: null,
  }));
  const plate = host.closest("[data-scene]")?.querySelector<HTMLElement>("[data-plate]");

  let chosen = first;
  let homes: Home[] = [];
  let fronts: Standing[] = [];
  let view = { width: 0, height: 0, left: 0, column: 0 };
  /** How it goes in is settled while nothing of it is seen. */
  let way: Way = "step";

  /** What a product's picture covers where it stands so, in pixels of the stage. */
  const pictureAt = (index: number, { x, y, scale }: Standing): Body => {
    const { look } = items[index]!;
    const high = (scale * look.tall) / (look.foot - look.top);
    const wide = high / HIGH;
    const middle = (look.base[0] + look.base[1]) / 2;
    return { left: x - middle * wide, top: y - look.foot * high, width: wide, height: wide * TALL };
  };
  const near = closeUp(() => shelf.calm() && !items.some((each) => gsap.isTweening(each)));
  const prints = printing(items, {
    chosen: () => chosen,
    widths: (index) =>
      homes.length
        ? {
            home: pictureAt(index, homes[index]!).width,
            front: pictureAt(index, fronts[index]!).width,
          }
        : null,
    turned: parts.turned,
    dressed: () => {
      goods.dataset.drawn = "";
      place();
      comeCloser();
    },
  });

  /** The pictures the camera will go into are made while everything stands, where there is a camera. */
  const comeCloser = () => {
    const worn = prints.wornBy(chosen);
    const live = host.closest<HTMLElement>("[data-journey]")?.dataset.live === "true";
    if (!worn || !live || !fronts.length || items[chosen]!.run) return near.drop();
    const at = pictureAt(chosen, fronts[chosen]!);
    const sight = { each: items[chosen]!, worn, at, view };
    near.make(prints.keyOf(chosen), boxes[chosen]!, sight, place);
  };

  /** Puts everything where it is now: the way to the front, the camera coming down, and going in. */
  const place = () => {
    if (!homes.length) return;
    const [over, into] = [shelf.over(), shelf.into()];
    const left = seen(into);
    const ready = near.ready(prints.keyOf(chosen));
    if (into === 0 || into === 1 || !ready) way = ready ? "deep" : "step";
    items.forEach((item, index) => {
      const front = fronts[index]!;
      const at = between(homes[index]!, front, item.out);
      const box = pictureAt(index, at);
      let size = at.scale / front.scale;
      // While the camera comes down to the floor what stands close comes up from under the frame soonest.
      box.top += over * view.height * (0.5 + 0.75 * Math.sqrt(size));
      const inFrontNow = index === chosen;
      let into_ = 0;
      if (inFrontNow && into > 0) {
        const spot = way === "deep" ? near.spot()! : { ...MIDDLE, wide: 1 };
        const [dx, dy] = [spot.x * box.width, spot.y * box.width * HIGH];
        const nearest = nearestOf(way, spot.wide * box.width, view);
        const lens = lensAt(into, { x: box.left + dx, y: box.top + dy }, nearest, view);
        size *= lens.scale;
        box.left = lens.x - dx * lens.scale;
        box.top = lens.y - dy * lens.scale;
        into_ = way === "deep" ? lens.scale : 0;
      } else if (item.out === 0 || item.out === 1) {
        box.left = Math.round(box.left);
        box.top = Math.round(box.top);
      }
      const { style } = boxes[index]!;
      style.transform = `translate3d(${box.left.toFixed(2)}px, ${box.top.toFixed(2)}px, 0) scale(${size.toFixed(5)})`;
      const depth = String(Math.round(100 * (at.scale / front.scale)));
      if (style.zIndex !== depth) style.zIndex = depth;
      const opacity = inFrontNow ? 1 : left;
      if (style.opacity !== String(opacity)) style.opacity = String(opacity);
      show(boxes[index]!, opacity > 0 && into < 1);
      if (inFrontNow) near.show(into_);
      show(item.small, item.out < TAKES || !item.whole);
      show(item.large, item.out > 0 && item.whole && !into_);
      item.large.style.opacity = String(Math.min(1, item.out / TAKES));
    });
    // Until all of them stand a product may pass where another's name is written: the names wait for that.
    const stand = over < STANDS && items.every(({ out }) => out === 0 || out === 1);
    if ("stand" in side.dataset !== stand) side.toggleAttribute("data-stand", stand);
    side.style.opacity = cost.style.opacity = String(left);
    // What has left is not to be reached any more, by hand or by key.
    if (host.inert !== (left === 0)) host.inert = left === 0;
    field.style.opacity = String(evened(into, way));
    show(field, into > 0);
    if (plate) plate.style.transform = into > 0 ? `scale(${1 + BEHIND * into * into})` : "";
  };

  const measure = () => {
    const { clientWidth: width, clientHeight: height } = goods;
    if (!width || !height || !words.offsetWidth) return;
    view = { width, height, left: words.offsetLeft, column: words.offsetWidth / WORDS };
    homes = homesOf(things, view);
    fronts = things.map((thing) => inFront(thing, view));
    items.forEach((_, index) => {
      const { width: wide, height: high } = pictureAt(index, fronts[index]!);
      Object.assign(boxes[index]!.style, { width: `${wide}px`, height: `${high}px` });
      prints.draw(index);
    });
    near.drop();
    parts.laid(
      things.map((thing, index) => ({
        home: bodyOf(thing, homes[index]!),
        front: bodyOf(thing, fronts[index]!),
      })),
    );
    place();
    comeCloser();
  };
  const watcher = new ResizeObserver(measure);
  watcher.observe(goods);
  /** The graphics card has lost all that was drawn. */
  const again = () => {
    near.drop();
    prints.again();
  };
  goods.addEventListener("contextrestored", again, true);
  const leave = [shelf.watch(place, prints.begin), shelf.follow(place)];

  return {
    /** They come near, or the journey stands still for them. */
    begin: prints.begin,
    wear(next: Wanted) {
      prints.wear(next);
      // What it wore is not what the camera is to go into any more.
      if (!prints.wornBy(chosen)) near.drop();
    },
    /** One walks to the front; the one that stood there goes home first. */
    choose(index: number) {
      if (index === chosen) return;
      chosen = index;
      near.drop();
      gsap.killTweensOf(items, "out");
      const quick = still();
      const others = items.filter((item, each) => each !== index && item.out > 0);
      items[index]!.lit.by = 0;
      prints.drawLarge(index);
      const step = { onUpdate: place, ease: "power2.inOut" };
      for (const item of others) {
        if (quick) item.out = 0;
        else gsap.to(item, { out: 0, duration: WALK.home, ...step });
      }
      const item = items[index]!;
      const [delay, duration] = [others.length ? WALK.after : 0, WALK.out];
      if (quick) item.out = 1;
      else gsap.to(item, { out: 1, delay, duration, ...step, onComplete: comeCloser });
      place();
    },
    item: (index: number) => items[index],
    redraw: () => prints.drawLarge(chosen),
    dispose() {
      near.drop();
      watcher.disconnect();
      goods.removeEventListener("contextrestored", again, true);
      leave.forEach((stop) => stop());
      prints.dispose();
      boxes.forEach((box) => box.remove());
      if (plate) plate.style.transform = "";
      host.inert = false;
    },
  };
}

export type ShelfStage = ReturnType<typeof mountStage>;
