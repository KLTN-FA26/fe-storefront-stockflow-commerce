"use client";

import gsap from "gsap";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { LANDING_ASSETS } from "./data/landing-assets";
import { LANDING_LINKS } from "./data/landing-facts";
import {
  type LayoutMethod,
  layoutsOf,
  type PrintFacts,
  type PrintLayout,
  type PrintProductType,
} from "./data/print-facts";
import {
  flatPieces,
  LAYOUT_NAMES,
  PRODUCT_LOOKS,
  type ProductLook,
  SEEDED_LAYOUTS,
  SEEDED_PRODUCT_TYPES,
} from "./data/product-looks";
import { FlatSheet, type SheetHandle } from "./flat-sheet";
import css from "./product-showcase.module.css";
import { shelf } from "./shelf";
import { groundHorizon, lineUp, shortest, SPOTS, thingOf } from "./shelf-layout";
import { useShopName } from "./shop-name";
import { artworkOf, drawPrinted, PICTURE, type Spin } from "./showcase-print";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const mm = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const unique = <T,>(values: readonly T[]) => Array.from(new Set(values));
/** The width a product's canvas is laid out at; the camera scales it from there. */
const BASE = 480;

/** The sizes the print configuration states for a layout; none when it states none. */
function sizesOf(
  product: PrintProductType,
  row: { layout: PrintLayout; methods: readonly LayoutMethod[] },
): string[] {
  const framed = row.methods.find((method) => method.frameWidthMm);
  return unique([
    ...flatPieces(product.shape, row.layout, product.templates[0]?.printAreas ?? [], {
      widthMm: framed?.frameWidthMm,
      heightMm: framed?.frameHeightMm,
    }).flatMap(({ area }) =>
      area ? [`Vùng in ${mm(area.widthMm)} × ${mm(area.heightMm)} mm`] : [],
    ),
    ...row.methods.flatMap((method) =>
      method.frameWidthMm
        ? [
            `Khung in ${mm(method.frameWidthMm)}` +
              (method.frameHeightMm ? ` × ${mm(method.frameHeightMm)} mm` : " mm"),
          ]
        : [],
    ),
  ]);
}

/** The layout a product is met in: the print all round it, where it is printed so. */
const firstOf = (layouts: readonly { layout: PrintLayout }[]): PrintLayout =>
  layouts.some(({ layout }) => layout === "FULL_WRAP") ? "FULL_WRAP" : layouts[0]!.layout;

/** The thing itself on its picture: the rest of the picture is clear, and lies over its neighbours. */
function bodyOf(look: ProductLook) {
  const [left, right] =
    look.shape === "CUP"
      ? [look.wall.leftTop, look.wall.rightTop]
      : [look.panel.left, look.panel.right];
  const share = PICTURE.height / (PICTURE.height + PICTURE.floor);
  return {
    left: `${left * 100}%`,
    width: `${(right - left) * 100}%`,
    top: `${look.top * share * 100}%`,
    height: `${(look.foot - look.top) * share * 100}%`,
  };
}

/**
 * What is printed on, at the journey's end: the things that arrive, standing on the ground the truck has just left,
 * each carrying the name typed at the top of the page. Choosing another moves the one camera over the one floor
 * (shelf-layout.ts); choosing a layout turns the cup round once with its new print. Product types, layouts, methods
 * and every size are the print configuration's (`print-facts.ts`), or its seed - without sizes - while the endpoint
 * is silent.
 */
export function ProductShowcase({ facts }: { facts: PrintFacts | null }) {
  const products = useMemo(() => {
    const types =
      facts && facts.productTypes.length > 0 ? facts.productTypes : SEEDED_PRODUCT_TYPES;
    return types
      .flatMap((type) => {
        const look = PRODUCT_LOOKS[type.code];
        const layouts = facts ? layoutsOf(facts, type.code) : (SEEDED_LAYOUTS[type.code] ?? []);
        return look && look.shape === type.shape && layouts.length > 0
          ? [{ ...type, look, layouts }]
          : [];
      })
      .slice(0, SPOTS.length);
  }, [facts]);
  const { printedName: name, ink } = useShopName();
  const [chosen, setChosen] = useState(0);
  /** The layout each product was left in. */
  const [layouts, setLayouts] = useState<Record<string, PrintLayout>>({});
  const [near, setNear] = useState(false);
  const [photos, setPhotos] = useState<Record<string, HTMLImageElement>>({});
  const stage = useRef<HTMLElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const spins = useRef(new Map<string, Spin>());
  /** How far along the line the camera is. */
  const camera = useRef({ at: 0 });
  const sheet = useRef<SheetHandle>(null);
  const things = useMemo(() => products.map((each) => thingOf(each.look)), [products]);

  const place = useCallback(() => {
    const host = stage.current;
    if (!host?.clientHeight) return;
    const { clientWidth: width, clientHeight: height } = host;
    const view = { width, height, horizon: groundHorizon(width, height) };
    const over = shelf.over();
    const line = lineUp(things, camera.current.at, view);
    products.forEach((each, index) => {
      const item = items.current[index];
      if (!item) return;
      const { x, y, scale, far } = line[index]!;
      const { foot, top, base, tall } = each.look;
      const high = (BASE * PICTURE.height) / PICTURE.width;
      const size = (scale * tall) / ((foot - top) * high);
      const middle = (base[0] + base[1]) / 2;
      // While the camera comes down to the floor what stands close comes up from under the frame soonest.
      const below = over * height * (0.5 + 0.75 / Math.sqrt(far));
      item.style.transform =
        `translate3d(${(x - middle * BASE * size).toFixed(2)}px, ` +
        `${(y - foot * high * size + below).toFixed(2)}px, 0) scale(${size.toFixed(4)})`;
      item.style.zIndex = String(Math.round(100 / far));
      // Further off it is darker and out of focus; it never turns to glass.
      const off = Math.min(1, (far - 1) / 4);
      item.style.filter =
        off > 0.01
          ? `brightness(${(1 - 0.34 * off ** 0.7).toFixed(3)}) blur(${((0.9 * off) / size).toFixed(2)}px)`
          : "";
    });
  }, [products, things]);

  // The photographs are fetched when the journey stands still for it, or, where it does not run, when they come near.
  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    const start = () => setNear(true);
    const leave = shelf.watch(place, start);
    const sized = new ResizeObserver(place);
    sized.observe(host);
    const watcher = new IntersectionObserver(
      (entries) => {
        const journey = host.closest<HTMLElement>("[data-journey]");
        if (journey?.dataset.live !== "true" && entries.some((entry) => entry.isIntersecting))
          start();
      },
      { rootMargin: "600px 0px" },
    );
    watcher.observe(host);
    place();
    return () => {
      leave();
      sized.disconnect();
      watcher.disconnect();
    };
  }, [place]);

  useEffect(() => {
    if (!near) return;
    let gone = false;
    const fetched = products.map(async ({ code, look }) => {
      const asset = LANDING_ASSETS[look.picture];
      if (!asset.ready) return;
      const image = new Image();
      image.src = asset.src;
      await image
        .decode()
        .then(() => {
          if (!gone) setPhotos((held) => ({ ...held, [code]: image }));
        })
        .catch(() => undefined);
    });
    void Promise.all(fetched).then(shelf.stand);
    return () => {
      gone = true;
    };
  }, [near, products]);

  const draw = useCallback(
    (index: number) => {
      const each = products[index];
      const canvas = canvases.current[index];
      const photo = each && photos[each.code];
      const spin = each && spins.current.get(each.code);
      if (canvas && photo && spin)
        drawPrinted(
          canvas,
          photo,
          each.look,
          spin.layers,
          spin.turn,
          true,
          spin.lit,
          Boolean(spin.run) || gsap.isTweening(spin),
        );
    },
    [products, photos],
  );

  const spinOf = useCallback((code: string): Spin => {
    let spin = spins.current.get(code);
    if (!spin)
      spins.current.set(
        code,
        (spin = { layers: [], turn: 0, lit: { from: 0, to: 0, by: 0 }, run: null }),
      );
    return spin;
  }, []);

  // Every product carries the print in the layout it was left in; one is redrawn only when its own print changes. A cup
  // given another layout takes it as it turns, a bag as it stands.
  const shown = useRef<Record<string, { layout: PrintLayout; print: string }>>({});
  useEffect(() => {
    if (!ink) return;
    products.forEach((each, index) => {
      const layout = layouts[each.code] ?? firstOf(each.layouts);
      const print = [ink, name, Boolean(photos[each.code])].join("|");
      const had = shown.current[each.code];
      if (had?.print === print && had.layout === layout) return;
      shown.current[each.code] = { layout, print };
      const spin = spinOf(each.code);
      const art = artworkOf(each.look, layout, ink, name);
      spin.run?.kill();
      gsap.killTweensOf([spin, spin.lit]);
      spin.lit.by = 0;
      const redraw = () => {
        draw(index);
        sheet.current?.ask();
      };
      const settle = () => {
        spin.run = null;
        spin.layers = [{ art, from: 0, show: 1 }];
        spin.turn = 0;
        redraw();
      };
      if (!had || had.print !== print || window.matchMedia(REDUCED_MOTION).matches) return settle();
      if (each.look.shape === "BAG") {
        const layer = { art, from: 0, show: 0 };
        // What is left of an earlier change gives way with it.
        spin.layers = [...spin.layers.slice(-1).map((last) => ({ ...last, show: 1 })), layer];
        spin.run = gsap.to(layer, {
          show: 1,
          duration: 0.45,
          ease: "none",
          onUpdate: redraw,
          onComplete: settle,
        });
        return;
      }
      // The new print begins just past the edge the lens can see, so it comes round whole and its start goes by once.
      const from = spin.turn + 0.5;
      spin.layers = [...spin.layers, { art, from, show: 1 }];
      const back = Math.ceil(from - 0.5) + 0.5;
      const turning = gsap.timeline({ onUpdate: redraw, onComplete: settle });
      if (layout === "TWO_SIDES")
        turning
          .to(spin, { turn: back, duration: 1.05, ease: "power2.inOut" })
          .to(spin, { turn: back + 0.5, duration: 1.05, ease: "power2.inOut" }, "+=0.5");
      else turning.to(spin, { turn: Math.ceil(from), duration: 2, ease: "power2.inOut" });
      spin.run = turning;
    });
  }, [products, layouts, ink, name, photos, draw, spinOf]);

  useEffect(() => {
    const held = camera.current;
    const turning = spins.current;
    return () => {
      gsap.killTweensOf(held);
      for (const spin of turning.values()) {
        spin.run?.kill();
        gsap.killTweensOf([spin, spin.lit]);
      }
    };
  }, []);

  const product = products[chosen];
  const laid = product && (layouts[product.code] ?? firstOf(product.layouts));
  const row = product?.layouts.find((each) => each.layout === laid);
  const rows = product
    ? Math.max(...product.layouts.map((each) => sizesOf(product, each).length))
    : 0;
  const spareRows = product && row ? rows - sizesOf(product, row).length : 0;
  const frameMm = row?.methods.find((method) => method.frameWidthMm)?.frameWidthMm;

  if (!product || !row) return null;

  const count = products.length;
  const still = () => window.matchMedia(REDUCED_MOTION).matches;
  const choose = (index: number) => {
    if (index === chosen) return;
    const held = camera.current;
    const to = Math.round(held.at) + shortest(Math.round(held.at), index, count);
    sheet.current?.leave();
    setChosen(index);
    gsap.killTweensOf(held, "at");
    if (still()) {
      held.at = to;
      place();
      return;
    }
    gsap.to(held, {
      at: to,
      duration: 0.95 + 0.25 * (Math.abs(to - held.at) - 1),
      ease: "power2.inOut",
      onUpdate: place,
    });
  };
  const lay = (layout: PrintLayout) => {
    if (layout === row.layout) return;
    sheet.current?.leave();
    setLayouts((held) => ({ ...held, [product.code]: layout }));
  };

  const sizes = sizesOf(product, row);

  return (
    <section ref={stage} aria-labelledby="shelf-title" className={css.shelf}>
      <div className={css.goods}>
        {products.map((each, index) => (
          <button
            key={each.code}
            ref={(node) => {
              items.current[index] = node;
            }}
            type="button"
            aria-label={each.name}
            aria-pressed={index === chosen}
            className={css.item}
            style={{ width: BASE }}
            onClick={() => choose(index)}
          >
            <canvas
              ref={(node) => {
                canvases.current[index] = node;
              }}
              width={PICTURE.width}
              height={PICTURE.height + PICTURE.floor}
            />
            <span className={css.body} style={bodyOf(each.look)} />
          </button>
        ))}
      </div>

      <div data-copy className={css.words}>
        <FlatSheet
          key="sheet"
          ref={sheet}
          product={product}
          layout={row.layout}
          frameMm={frameMm}
          ink={ink}
          name={name}
          things={things}
          spareRows={spareRows}
          spin={() => spins.current.get(product.code)}
          redraw={() => draw(chosen)}
        />
        <h2 id="shelf-title" className={css.kinds}>
          Nhận in {count} loại ly và túi
        </h2>
        <p key={product.code} data-part="name" className={css.name} aria-live="polite">
          {product.name}
        </p>
        <div data-part="about" className={css.about}>
          <div className={css.controls}>
            <div role="group" aria-label="Bố cục in" className={css.layouts}>
              {product.layouts.map(({ layout }) => (
                <button
                  key={layout}
                  type="button"
                  aria-pressed={layout === row.layout}
                  onClick={() => lay(layout)}
                >
                  {LAYOUT_NAMES[layout]}
                </button>
              ))}
            </div>
            <div className={css.turns}>
              <button
                type="button"
                aria-label="Sản phẩm trước"
                onClick={() => choose((chosen + count - 1) % count)}
              >
                <ArrowLeft aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Sản phẩm sau"
                onClick={() => choose((chosen + 1) % count)}
              >
                <ArrowRight aria-hidden />
              </button>
            </div>
          </div>
          <p className={css.methods}>
            Công nghệ in:{" "}
            {row.methods.map((method) => method.name.toLocaleLowerCase("vi")).join(", ")}
            {sizes.map((size) => (
              <span key={size}>{size}</span>
            ))}
          </p>
        </div>
        <Link href={LANDING_LINKS.products} data-part="link" className={css.link}>
          Xem chi tiết sản phẩm
        </Link>
      </div>
    </section>
  );
}
