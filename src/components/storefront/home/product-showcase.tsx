"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { LANDING_ASSETS } from "./data/landing-assets";
import { LANDING_LINKS } from "./data/landing-facts";
import { layoutsOf, type PrintFacts, type PrintLayout } from "./data/print-facts";
import {
  flatPieces,
  LAYOUT_NAMES,
  PRODUCT_LOOKS,
  SEEDED_LAYOUTS,
  SEEDED_PRODUCT_TYPES,
  type ProductLook,
} from "./data/product-looks";
import css from "./product-showcase.module.css";
import { SectionLead, SectionTitle } from "./section";
import { useShopName } from "./shop-name";
import { drawBand, drawFace, drawFlat, drawPrinted, wallBand } from "./showcase-print";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const mm = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const unique = <T,>(values: readonly T[]) => Array.from(new Set(values));

/** Where a product stands in the line-up, by how many places it is from the chosen one (which stands in front). */
const PLACES: Record<number, { x: number; scale: number; lift: number; dim: number }> = {
  [-2]: { x: -358, scale: 0.4, lift: 40, dim: 0.62 },
  [-1]: { x: -232, scale: 0.54, lift: 24, dim: 0.9 },
  0: { x: 0, scale: 1, lift: 0, dim: 1 },
  1: { x: 232, scale: 0.54, lift: 24, dim: 0.9 },
  2: { x: 358, scale: 0.4, lift: 40, dim: 0.62 },
  3: { x: 440, scale: 0.25, lift: 56, dim: 0.4 },
};

/** The artwork of a layout for a product: a band to bend round a cup, or the face of a bag. */
function artworkOf(look: ProductLook, layout: PrintLayout, ink: string, name: string) {
  const art = document.createElement("canvas");
  if (look.shape === "CUP") drawBand(art, layout, ink, name, wallBand(look.wall));
  else {
    const { left, right, top, bottom } = look.panel;
    drawFace(art, layout, ink, name, ((right - left) * 4) / ((bottom - top) * 5));
  }
  return art;
}

/**
 * Section 4: what is printed on. The six things stand in a line on a lit floor, each carrying the name the visitor
 * typed at the top of the page; the chosen one comes forward. Choosing a print layout changes the print on it - one
 * mark, the mark on both sides, a sleeve all the way round - and on its piece laid flat beside it. Product types,
 * layouts, methods and every size are the print configuration's (`print-facts.ts`), or its seed - without sizes or
 * limits - while the endpoint is silent.
 */
export function ProductShowcase({ facts }: { facts: PrintFacts | null }) {
  const products = useMemo(() => {
    const types =
      facts && facts.productTypes.length > 0 ? facts.productTypes : SEEDED_PRODUCT_TYPES;
    return types.flatMap((type) => {
      const look = PRODUCT_LOOKS[type.code];
      const layouts = facts ? layoutsOf(facts, type.code) : (SEEDED_LAYOUTS[type.code] ?? []);
      return look && look.shape === type.shape && layouts.length > 0
        ? [{ ...type, look, layouts }]
        : [];
    });
  }, [facts]);
  const { name, ink } = useShopName();
  const [chosen, setChosen] = useState(0);
  const [layout, setLayout] = useState<PrintLayout | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const flat = useRef<HTMLCanvasElement>(null);
  const photos = useRef(new Map<string, HTMLImageElement>());
  const [loaded, setLoaded] = useState(0);
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  /** The hero's turning: where it is, and how much of a full spin a change of layout still owes. */
  const turning = useRef({ turn: 0, owed: 0 });

  // The photographs are fetched when the section comes near; the turning runs only while it is on screen.
  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setNear(true);
          setOnScreen(entry.isIntersecting && entry.intersectionRatio > 0.2);
        }
      },
      { rootMargin: "400px 0px", threshold: [0, 0.2, 0.5] },
    );
    watcher.observe(host);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    for (const product of products) {
      if (photos.current.has(product.code)) continue;
      const asset = LANDING_ASSETS[product.look.picture];
      if (!asset.ready) continue;
      const image = new Image();
      image.onload = () => setLoaded((count) => count + 1);
      image.src = asset.src;
      photos.current.set(product.code, image);
    }
  }, [near, products]);

  const product = products[chosen] ?? products[0];
  const row = product?.layouts.find((each) => each.layout === layout) ?? product?.layouts[0];
  const shown = row?.layout;
  const code = product?.code;

  // Every product carries the print; the chosen one in the chosen layout, the others in their first.
  const arts = useRef(new Map<string, HTMLCanvasElement>());
  useEffect(() => {
    if (!ink) return;
    products.forEach((each, index) => {
      const eachLayout = each.code === code ? shown : each.layouts[0]?.layout;
      const photo = photos.current.get(each.code);
      const canvas = canvases.current[index];
      if (!eachLayout || !photo?.complete || !photo.naturalWidth || !canvas) return;
      const art = artworkOf(each.look, eachLayout, ink, name);
      arts.current.set(each.code, art);
      drawPrinted(canvas, photo, each.look, art, each.code === code ? turning.current.turn : 0);
    });
  }, [products, code, shown, ink, name, loaded]);

  // The chosen cup turns: a sway when the mark is on one side, all the way round when the print is.
  useEffect(() => {
    if (!onScreen || !product || !shown || product.look.shape !== "CUP") return;
    if (window.matchMedia(REDUCED_MOTION).matches) return;
    const index = products.indexOf(product);
    let frame = 0;
    let last = performance.now();
    let clock = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      const state = turning.current;
      if (state.owed > 0) {
        const step = Math.min(state.owed, dt * (0.35 + state.owed * 2.4));
        state.turn += step;
        state.owed -= step;
      } else if (shown === "ONE_SIDE") {
        // Settle towards the front, then sway.
        const rest = Math.round(state.turn) + 0.055 * Math.sin(clock * 0.9);
        state.turn += (rest - state.turn) * Math.min(1, dt * 3);
      } else {
        state.turn += dt / 14;
      }
      const photo = photos.current.get(product.code);
      const canvas = canvases.current[index];
      const art = arts.current.get(product.code);
      if (photo?.complete && photo.naturalWidth && canvas && art)
        drawPrinted(canvas, photo, product.look, art, state.turn);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [onScreen, product, products, shown, loaded]);

  const template = product?.templates[0];
  const framed = row?.methods.find((method) => method.frameWidthMm);
  const sized = useMemo(
    () =>
      product && row
        ? flatPieces(product.shape, row.layout, template?.printAreas ?? [], {
            widthMm: framed?.frameWidthMm,
            heightMm: framed?.frameHeightMm,
          }).flatMap((piece) => (piece.area ? [piece.area] : []))
        : [],
    [product, row, template, framed],
  );

  // The piece laid flat, with the same print; it unrolls again at every change.
  useEffect(() => {
    if (!flat.current || !product || !shown || !ink) return;
    drawFlat(
      flat.current,
      product.look,
      shown,
      ink,
      name,
      sized.length > 0 ? sized.map((area) => area.widthMm / area.heightMm) : null,
    );
  }, [product, shown, ink, name, sized]);
  if (!product || !row) return null;
  const count = products.length;
  const frames = unique(
    row.methods.flatMap((method) =>
      method.frameWidthMm
        ? [
            `rộng ${mm(method.frameWidthMm)} mm` +
              (method.frameHeightMm ? `, cao ${mm(method.frameHeightMm)} mm` : ""),
          ]
        : [],
    ),
  );
  const limits = new Map(facts?.methods.map((method) => [method.name, method]) ?? []);
  const choose = (index: number) => {
    setChosen(index);
    setLayout(null);
    turning.current = { turn: 0, owed: 0 };
  };

  return (
    <section aria-labelledby="shelf-title" className={css.section}>
      <div className="mx-auto w-full max-w-[min(90rem,var(--page-w,85rem))] px-10 py-20">
        <div className="flex items-end justify-between gap-x-10">
          <div>
            <SectionTitle id="shelf-title">In trên {count} loại ly và túi</SectionTitle>
            <SectionLead className={cn(css.lead, "mt-3")}>
              Chọn một loại, đổi bố cục in và xem tên quán của bạn trên đó.
            </SectionLead>
          </div>
          <Link href={LANDING_LINKS.products} className={css.button}>
            Xem sản phẩm nhận in
          </Link>
        </div>

        <div ref={stage} data-enter="window" className={cn(css.stage, "mt-10")}>
          <div className={css.floor} aria-hidden />
          <p className={css.heading} aria-live="polite">
            <span>
              {String(chosen + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
            </span>
            <strong key={product.code}>{product.name}</strong>
          </p>

          <div role="tablist" aria-label="Loại sản phẩm" className={css.lineup}>
            {products.map((each, index) => {
              let away = (((index - chosen) % count) + count) % count;
              if (away > 3) away -= count;
              const place = PLACES[away] ?? { x: 0, scale: 0.2, lift: 60, dim: 0 };
              return (
                <button
                  key={each.code}
                  type="button"
                  role="tab"
                  aria-selected={index === chosen}
                  aria-label={each.name}
                  tabIndex={place.dim === 0 ? -1 : 0}
                  className={css.item}
                  style={{
                    transform: `translate(${place.x}px, ${-place.lift}px) scale(${place.scale})`,
                    opacity: place.dim,
                    zIndex: 10 - Math.abs(away),
                    filter:
                      away === 0
                        ? "none"
                        : `blur(${Math.abs(away) * 0.6}px) brightness(${0.55 + place.dim * 0.3})`,
                  }}
                  onClick={() => choose(index)}
                >
                  <span
                    key={index === chosen ? `${shown}` : "still"}
                    className={css.turn}
                    data-shape={each.shape}
                  >
                    <canvas
                      ref={(node) => {
                        canvases.current[index] = node;
                      }}
                      width={720}
                      height={900}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div className={css.panel}>
            <p className={css.label}>Bố cục in</p>
            <div role="group" aria-label="Bố cục in" className={css.layouts}>
              {product.layouts.map((each) => (
                <button
                  key={each.layout}
                  type="button"
                  aria-pressed={each.layout === row.layout}
                  onClick={() => {
                    if (each.layout === row.layout) return;
                    setLayout(each.layout);
                    turning.current.owed = 1;
                  }}
                >
                  {LAYOUT_NAMES[each.layout]}
                </button>
              ))}
            </div>

            <figure key={`flat-${product.code}-${row.layout}`} className={css.flat}>
              <canvas ref={flat} width={960} height={420} aria-hidden />
              <figcaption>
                Khuôn in trải phẳng
                {sized.map((area) => (
                  <span key={area.code}>
                    {sized.length > 1 ? `${area.name}: ` : ""}
                    {mm(area.widthMm)} × {mm(area.heightMm)} mm
                  </span>
                ))}
                {frames.map((frame) => (
                  <span key={frame}>Khung in {frame}</span>
                ))}
              </figcaption>
            </figure>

            <p className={css.label}>Cách in</p>
            <ul key={`methods-${product.code}-${row.layout}`} className={css.methods}>
              {row.methods.map((method) => {
                const limit = limits.get(method.name);
                return (
                  <li key={method.name}>
                    <strong>{method.name}</strong>
                    {limit ? (
                      <span>
                        Tối đa {limit.maxColours} màu{limit.whiteInk ? ", in được mực trắng" : ""}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
