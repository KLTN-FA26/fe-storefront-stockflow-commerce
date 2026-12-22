"use client";

import gsap from "gsap";
import { type PointerEvent, type Ref, useEffect, useImperativeHandle, useRef } from "react";

import type { PrintLayout, PrintProductType, PrintShape } from "./data/print-facts";
import type { ProductLook } from "./data/product-looks";
import css from "./product-showcase.module.css";
import { groundHorizon, lineUp, type Thing } from "./shelf-layout";
import { artworkOf, type Spin } from "./showcase-print";
import {
  areasOf,
  boxOf,
  drawSheet,
  edgeAt,
  placeOn,
  placeUnder,
  type Sheet,
  sheetOf,
  sideOf,
  type Showing,
  type Stock,
} from "./showcase-sheet";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const still = () => window.matchMedia(REDUCED_MOTION).matches;

/** The room round the sheet on its canvas for its shadow, in pixels. */
const BLEED = 40;
/** The sheet keeps this far from the front product, and is never wider than this. */
const CLEAR = 30;
const WIDEST = 720;
/** How long it takes from one shape to the next, in seconds. */
const CHANGE = 0.6;

/** What is written at the sheet: under its first area, under its second, and beside the seam. */
const SEAM = "Đường nối";
const LABELS: Record<PrintShape, Record<PrintLayout, readonly [string, string, string]>> = {
  CUP: {
    ONE_SIDE: ["Vùng in", "", ""],
    TWO_SIDES: ["Mặt trước", "Mặt sau", ""],
    FULL_WRAP: ["Vùng in", "", SEAM],
  },
  BAG: {
    ONE_SIDE: ["Mặt trước", "Mặt sau", ""],
    TWO_SIDES: ["Mặt trước", "Mặt sau", ""],
    FULL_WRAP: ["Mặt trước", "Mặt sau", ""],
  },
};

/** How far down the sheet's lower edge is at `x`, both from its middle. */
function edgeUnder(sheet: Sheet, x: number): number {
  if (sheet.bend * sheet.long < 1e-4) return sheet.high / 2;
  const radius = 1 / sheet.bend;
  const inner = radius - sheet.high / 2;
  const [end, foot] = placeOn(sheet, 1 + sheet.flap, 1);
  return Math.abs(x) >= end ? foot : radius - Math.sqrt(inner * inner - x * x);
}

/** Up in the first eighth of the way, down in the last. */
const bump = (at: number) => Math.min(1, 8 * at, 8 * (1 - at));

export interface SheetHandle {
  /** Draw it again: the product has turned. */
  ask: () => void;
  /** Nothing of it is pointed at any more. */
  leave: () => void;
}

/**
 * The front product's sheet laid flat, in the room between its name and the controls. It becomes the sheet of whatever
 * product and layout is chosen, from whatever it is at that moment; while the cup turns, the part of the sheet the cup
 * shows is lit; and an area pointed at here is turned to and picked out on the product.
 */
export function FlatSheet({
  ref,
  product,
  layout,
  frameMm,
  ink,
  name,
  things,
  spareRows,
  spin,
  redraw,
}: {
  ref: Ref<SheetHandle>;
  product: PrintProductType & { look: ProductLook };
  layout: PrintLayout;
  frameMm: number | undefined;
  ink: string | null;
  name: string;
  things: readonly Thing[];
  /** Rows of figures this layout lacks that another of the product has: the sheet's room does not change with them. */
  spareRows: number;
  spin: () => Spin | undefined;
  redraw: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const stocks = useRef(new Map<string, { key: string; stock: Stock }>());
  const showing = useRef<Showing | null>(null);
  const change = useRef<gsap.core.Tween | null>(null);
  const room = useRef({ top: 0, height: 0 });
  /** What of the sheet is pointed at. */
  const pointed = useRef("");
  /** The ink and name it was last drawn with. */
  const printed = useRef("");
  const frame = useRef(0);
  const spinning = useRef(spin);
  useEffect(() => {
    spinning.current = spin;
  });

  /** Where the sheet's middle is, from the corner of its room. */
  const middleOf = (sheet: Sheet) => {
    const box = boxOf(sheet);
    const { top, height } = room.current;
    return { x: box.half, y: top + (height - (box.foot - box.top)) / 2 - box.top };
  };

  const paint = () => {
    const now = showing.current;
    const on = canvas.current;
    if (!now || !on?.clientWidth) return;
    const { sheet } = now;
    const { x, y } = middleOf(sheet);
    const cup = now.stock.look.shape === "CUP";
    const turning = spinning.current();
    const along = cup ? (turning?.run?.progress() ?? 0) : 0;
    now.facing = sheet.front + (turning?.turn ?? 0);
    now.dim = Math.max(cup && sheet.ground === 1 ? 0.38 * now.pickedBy : 0, bump(along));
    drawSheet(
      on,
      { ...now, pickedBy: sheet.ground === 1 ? 0 : now.pickedBy },
      {
        x: x + BLEED,
        y: y + BLEED,
        ratio: on.width / on.clientWidth,
        fine: !change.current && !along,
      },
    );
    const areas = areasOf(sheet);
    const middle = ([from, to]: readonly [number, number]) => (from + to) / 2;
    // One name goes under the middle of all that is printed, two each under its own.
    const two = Boolean(labels.current[1]?.firstChild);
    const first = !cup
      ? sheet.front
      : two
        ? middle(areas[0]!)
        : middle([areas[0]![0], areas.at(-1)![1]]);
    const second = cup ? middle(areas.at(-1)!) : sheet.front + 0.5;
    // Clear of the sheet's edge along the whole of each word, however the edge runs there, and both on one line.
    const names = [first, second].map((u, index) => {
      const word = labels.current[index]?.firstElementChild;
      const [px] = placeOn(sheet, u, 1);
      const half = word instanceof HTMLElement ? word.offsetWidth / 2 : 0;
      return { px, down: Math.max(edgeUnder(sheet, px - half), edgeUnder(sheet, px + half)) };
    });
    const down = two ? Math.max(...names.map((each) => each.down)) : names[0]!.down;
    names.forEach(({ px }, index) => {
      const label = labels.current[index];
      if (label)
        label.style.transform = `translate(${(x + px).toFixed(1)}px, ${(y + down + 5).toFixed(1)}px)`;
    });
    const seam = labels.current[2];
    if (seam?.firstChild) {
      const [fromX, fromY] = placeOn(sheet, sheet.flap ? 1 : (areas.at(-1)![1] + 1) / 2, 1);
      const [endX, endY] = placeOn(sheet, 1 + sheet.flap, 1);
      const [left, top] = [endX + 12, endY + 2];
      seam.style.transform = `translate(${(x + left).toFixed(1)}px, ${(y + top).toFixed(1)}px)`;
      seam.style.setProperty("--along", `${(left - 5 - fromX).toFixed(1)}px`);
      seam.style.setProperty("--down", `${(top + 10 - fromY - 3).toFixed(1)}px`);
    }
  };
  /** One frame draws it once, whatever asked for it. */
  const ask = () => {
    frame.current ||= requestAnimationFrame(() => {
      frame.current = 0;
      paint();
    });
  };

  useEffect(() => {
    const words = host.current?.parentElement;
    const stage = words?.parentElement;
    const on = canvas.current;
    if (!words || !stage || !on || !ink) return;

    const lay = (jump: boolean) => {
      const part = (which: string) => words.querySelector<HTMLElement>(`[data-part="${which}"]`);
      const [title, about] = [part("name"), part("about")];
      const { clientWidth: width, clientHeight: height } = stage;
      if (!title || !about || !height) return;
      const view = { width, height, horizon: groundHorizon(width, height) };
      const reach = Math.min(
        ...things.map((thing, index) => {
          const { x, scale } = lineUp(things, index, view)[index]!;
          return x - thing.half * scale;
        }),
      );
      const bag = product.shape === "BAG";
      // Beside a cup's sheet its seam is named, which takes a little more.
      const free = Math.min(WIDEST, reach - words.offsetLeft - CLEAR - (bag ? 0 : 14));
      const top = title.offsetTop + title.offsetHeight + 25;
      const foot = about.offsetTop - spareRows * 24 - (bag ? 37 : 34);
      const [wide, high] = [free + 2 * BLEED, height - words.offsetTop + BLEED];
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const [across, down] = [Math.round(wide * ratio), Math.round(high * ratio)];
      if (on.width !== across || on.height !== down) {
        on.width = across;
        on.height = down;
        on.style.width = `${wide}px`;
        on.style.height = `${high}px`;
      }

      const { look } = product;
      const side = sideOf(product.templates[0]?.printAreas ?? []);
      const key = [ink, name, side].join("|");
      let held = stocks.current.get(product.code);
      if (held?.key !== key) {
        const flat = (each: PrintLayout) => artworkOf(look, each, ink, name).flat;
        held = { key, stock: { look, side, front: flat("ONE_SIDE"), round: flat("FULL_WRAP") } };
        stocks.current.set(product.code, held);
      }
      const { stock } = held;
      const box = boxOf(sheetOf(stock, layout, 1, frameMm));
      const long = Math.min(free / (2 * box.half), (foot - top) / (box.foot - box.top));
      const target = sheetOf(stock, layout, long, frameMm);

      const now = showing.current;
      change.current?.kill();
      change.current = null;
      if (!now || jump || still()) {
        const rest = { facing: 0, dim: 0, picked: 0, pickedBy: 0 };
        room.current = { top, height: foot - top };
        showing.current = { sheet: target, stock, before: null, mix: 1, ...rest };
        return ask();
      }
      const other = now.stock.look !== look;
      if (other) {
        // Changed again half-way: whichever of the two is seen more is the one that gives way.
        now.before = now.before && now.mix < 0.5 ? now.before : now.stock;
        now.mix = 0;
      }
      now.stock = stock;
      const from = { ...now.sheet };
      const mixed = now.mix;
      const stood = { ...room.current };
      const way = { at: 0 };
      change.current = gsap.to(way, {
        at: 1,
        duration: CHANGE,
        // Another product's name may take the place the sheet is in: it leaves at once.
        ease: other ? "power4.out" : "power3.inOut",
        onUpdate: () => {
          for (const each of Object.keys(target) as (keyof Sheet)[])
            now.sheet[each] = from[each] + (target[each] - from[each]) * way.at;
          room.current = {
            top: stood.top + (top - stood.top) * way.at,
            height: stood.height + (foot - top - stood.height) * way.at,
          };
          now.mix = mixed + (1 - mixed) * way.at;
          ask();
        },
        onComplete: () => {
          now.before = null;
          change.current = null;
          ask();
        },
      });
    };

    // Another name or ink is simply there; another product or layout is moved to.
    const print = `${ink}|${name}`;
    lay(printed.current !== print);
    printed.current = print;
    let seen = false;
    const sized = new ResizeObserver(() => {
      if (seen) lay(true);
      seen = true;
    });
    sized.observe(stage);
    let gone = false;
    void document.fonts?.ready.then(() => {
      if (!gone && !change.current) lay(true);
    });
    return () => {
      gone = true;
      sized.disconnect();
    };
    // `ask` and `paint` only read refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product, layout, frameMm, ink, name, things, spareRows]);

  useEffect(
    () => () => {
      change.current?.kill();
      cancelAnimationFrame(frame.current);
    },
    [],
  );

  const pointAt = (place: { u: number; v: number } | null) => {
    const now = showing.current;
    const turning = spin();
    // A cup that is turning to show another print is left to finish.
    if (!now || !turning || turning.run) return;
    const { sheet } = now;
    const cup = product.shape === "CUP";
    const areas = areasOf(sheet).map((each) => edgeAt(sheet, each, place?.v ?? 0.5));
    const round = sheet.ground === 1;
    const inside = place && place.v >= sheet.top && place.v <= sheet.foot;
    const area = inside ? areas.findIndex(([from, to]) => place.u >= from && place.u <= to) : -1;
    const key = !inside || area < 0 ? "" : cup && round ? place.u.toFixed(2) : String(area);
    if (pointed.current === key) return;
    pointed.current = key;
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

  useImperativeHandle(ref, () => ({ ask, leave: () => pointAt(null) }));

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const now = showing.current;
    if (!now) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const { x, y } = middleOf(now.sheet);
    pointAt(
      placeUnder(
        now.sheet,
        event.clientX - rect.left - BLEED - x,
        event.clientY - rect.top - BLEED - y,
      ),
    );
  };

  // A plastic cup is printed as a cup: nothing is glued, the print's two ends leave a gap.
  const moulded = product.look.surface === "plastic";
  return (
    <div ref={host} className={css.flat} aria-hidden>
      <canvas
        ref={canvas}
        style={{ left: -BLEED, top: -BLEED }}
        onPointerMove={point}
        onPointerLeave={() => pointAt(null)}
      />
      {LABELS[product.shape][layout].map((text, index) => (
        <span
          key={index}
          ref={(node) => {
            labels.current[index] = node;
          }}
          data-seam={index === 2}
        >
          {text ? <b key={text}>{text === SEAM && moulded ? "Khe hở" : text}</b> : null}
        </span>
      ))}
    </div>
  );
}
