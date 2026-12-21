"use client";

import gsap from "gsap";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { LANDING_ASSETS } from "./data/landing-assets";
import { LANDING_LINKS } from "./data/landing-facts";
import { layoutsOf, type PrintFacts, type PrintLayout } from "./data/print-facts";
import {
  areaOnPicture,
  FLAT_BOX,
  flatPieces,
  LAYOUT_NAMES,
  PICTURE_BOX,
  PRODUCT_LOOKS,
  SEEDED_LAYOUTS,
  SEEDED_PRODUCT_TYPES,
} from "./data/product-looks";
import css from "./product-showcase.module.css";
import { LandingSection, SectionLead, SectionLink, SectionTitle } from "./section";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const mm = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
const unique = <T,>(values: readonly T[]) => Array.from(new Set(values));

/**
 * Section 4: what is printed on, one thing at a time. The visitor picks a product and a print layout; the print area
 * is drawn over the product's photograph and laid flat beside it, with the methods that print it so. Product types,
 * layouts, methods and sizes are the print configuration's (`print-facts.ts`), or its seed - without sizes - while
 * the endpoint is silent. A size in millimetres is shown only where the system stores one.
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
  const [chosen, setChosen] = useState(0);
  const [layout, setLayout] = useState<PrintLayout | null>(null);
  const view = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  // The first drawing waits until the section is on screen.
  useEffect(() => {
    const host = view.current;
    if (!host) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          watcher.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    watcher.observe(host);
    return () => watcher.disconnect();
  }, []);

  const product = products[chosen] ?? products[0];
  const row = product?.layouts.find((each) => each.layout === layout) ?? product?.layouts[0];
  const code = product?.code;
  const shown = row?.layout;

  // A new product slides in; a new layout only redraws its outline and unrolls its flat sheet again.
  const lastCode = useRef<string | undefined>(undefined);
  useEffect(() => {
    const host = view.current;
    if (!host || !code || !seen || window.matchMedia(REDUCED_MOTION).matches) return;
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      // Absolute times: a relative position has nothing to stand on when the picture's own move is left out.
      const start = lastCode.current !== code ? 0.2 : 0;
      if (start > 0) {
        timeline.fromTo(
          "[data-picture]",
          { opacity: 0, xPercent: 8, scale: 0.96, filter: "blur(12px)" },
          { opacity: 1, xPercent: 0, scale: 1, filter: "blur(0px)", duration: 0.6 },
          0,
        );
      }
      timeline.fromTo(
        "[data-outline]",
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" },
        start,
      );
      timeline.fromTo("[data-area]", { opacity: 0 }, { opacity: 1, duration: 0.3 }, start + 0.4);
      timeline.fromTo(
        "[data-flat]",
        { scaleX: 0.06, opacity: 0, transformOrigin: "0% 50%" },
        { scaleX: 1, opacity: 1, duration: 0.6 },
        start + 0.4,
      );
      timeline.fromTo(
        "[data-fact]",
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, stagger: 0.06 },
        start + 0.65,
      );
    }, host);
    lastCode.current = code;
    return () => context.revert();
  }, [code, shown, seen]);

  if (!product || !row) return null;
  const picture = LANDING_ASSETS[product.look.picture];
  const template = product.templates[0];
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
  const framed = row.methods.find((method) => method.frameWidthMm);
  const pieces = flatPieces(product.shape, row.layout, template?.printAreas ?? [], {
    widthMm: framed?.frameWidthMm,
    heightMm: framed?.frameHeightMm,
  });
  const sized = pieces.flatMap((piece) => (piece.area ? [piece.area] : []));

  return (
    <LandingSection labelledBy="shelf-title">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-7">
          <SectionTitle id="shelf-title">
            {products.length} loại ly và túi đang nhận in
          </SectionTitle>
        </div>
        <SectionLead className="col-span-4 col-start-9 self-end">
          Chọn một loại để xem vùng in của từng bố cục. Giá và quy cách thùng nằm trong danh mục,
          xem được sau khi đăng nhập.
        </SectionLead>
      </div>

      <div ref={view} className={cn(css.showcase, "mt-14 grid grid-cols-12 gap-x-6")}>
        <div
          role="tablist"
          aria-label="Loại sản phẩm"
          aria-orientation="vertical"
          className={cn(css.names, "col-span-3")}
        >
          {products.map((each, index) => (
            <button
              key={each.code}
              type="button"
              role="tab"
              aria-selected={index === chosen}
              className={css.name}
              onClick={() => {
                setChosen(index);
                setLayout(null);
              }}
            >
              <span>{String(index + 1).padStart(2, "0")}</span>
              {each.name}
            </button>
          ))}
        </div>

        <div className={cn(css.plinth, "col-span-5")}>
          <div data-picture className={css.picture}>
            {picture.ready ? (
              <Image
                key={picture.src}
                src={picture.src}
                alt={`${product.name}, chưa in`}
                fill
                sizes="30vw"
                className="object-contain"
              />
            ) : null}
            <svg
              viewBox={`0 0 ${PICTURE_BOX.width} ${PICTURE_BOX.height}`}
              className={css.overlay}
              aria-hidden
            >
              <path data-area d={areaOnPicture(product.look, row.layout)} className={css.area} />
              <path
                data-outline
                d={areaOnPicture(product.look, row.layout)}
                pathLength={1}
                className={css.outline}
              />
            </svg>
          </div>
        </div>

        <div className="col-span-4 flex flex-col">
          <div role="group" aria-label="Bố cục in" className="flex flex-wrap gap-2">
            {product.layouts.map((each) => (
              <button
                key={each.layout}
                type="button"
                aria-pressed={each.layout === row.layout}
                className={css.chip}
                onClick={() => setLayout(each.layout)}
              >
                {LAYOUT_NAMES[each.layout]}
              </button>
            ))}
          </div>
          <figure className={css.sheet}>
            <svg data-flat viewBox={`0 0 ${FLAT_BOX.width} ${FLAT_BOX.height}`} aria-hidden>
              {pieces.map((piece) => (
                <g key={piece.path}>
                  <path d={piece.path} className={css.flat} />
                  {piece.area ? (
                    <>
                      <path
                        className={css.measure}
                        d={`M${piece.box.x} ${piece.box.y + piece.box.height + 3}h${piece.box.width}m0 -1.2v2.4M${piece.box.x} ${piece.box.y + piece.box.height + 1.8}v2.4`}
                      />
                      <text
                        x={piece.box.x + piece.box.width / 2}
                        y={piece.box.y + piece.box.height + 7.6}
                        className={css.measureText}
                      >
                        {mm(piece.area.widthMm)} mm
                      </text>
                    </>
                  ) : null}
                </g>
              ))}
            </svg>
            <figcaption data-fact>
              Vùng in trải phẳng
              {sized.length > 0 && template ? ` của ${template.variantName ?? template.name}` : ""}
            </figcaption>
          </figure>
          <dl className={css.facts}>
            <div data-fact>
              <dt>Bố cục</dt>
              <dd>{LAYOUT_NAMES[row.layout]}</dd>
            </div>
            <div data-fact>
              <dt>Cách in</dt>
              <dd>{row.methods.map((method) => method.name).join(", ")}</dd>
            </div>
            {sized.length > 0 ? (
              <div data-fact>
                <dt>Vùng in</dt>
                <dd>
                  {sized.map((area) => (
                    <span key={area.code} className="block">
                      {sized.length > 1 ? `${area.name}: ` : ""}
                      {mm(area.widthMm)} × {mm(area.heightMm)} mm
                    </span>
                  ))}
                </dd>
              </div>
            ) : null}
            {frames.length > 0 ? (
              <div data-fact>
                <dt>Khung in</dt>
                <dd>{frames.join("; ")}</dd>
              </div>
            ) : null}
          </dl>
          <SectionLink href={LANDING_LINKS.products} className="mt-auto pt-8">
            Xem sản phẩm nhận in
          </SectionLink>
        </div>
      </div>
    </LandingSection>
  );
}
