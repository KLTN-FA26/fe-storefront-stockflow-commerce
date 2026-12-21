"use client";

import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { LANDING_LINKS } from "./data/landing-facts";
import { layoutsOf, type PrintFacts, type PrintLayout } from "./data/print-facts";
import {
  LAYOUT_NAMES,
  PRINT_AREAS,
  PRODUCT_PICTURES,
  SEEDED_LAYOUTS,
  SEEDED_PRODUCT_TYPES,
} from "./data/product-looks";
import css from "./product-showcase.module.css";
import { LandingSection, SectionLead, SectionLink, SectionTitle } from "./section";
import { ShelfItem } from "./standins";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Section 4: what is printed on, one thing at a time. The visitor picks a product and a print layout; the print area
 * is drawn over the product's picture and laid flat beside it, with the methods that print it so. Product types,
 * layouts and methods are the print configuration's (`print-facts.ts`), or its seed while the endpoint is silent.
 */
export function ProductShowcase({ facts }: { facts: PrintFacts | null }) {
  const products = useMemo(() => {
    const types =
      facts && facts.productTypes.length > 0 ? facts.productTypes : SEEDED_PRODUCT_TYPES;
    return types
      .filter((type) => PRODUCT_PICTURES[type.code])
      .map((type) => ({
        ...type,
        layouts: facts ? layoutsOf(facts, type.code) : (SEEDED_LAYOUTS[type.code] ?? []),
      }))
      .filter((type) => type.layouts.length > 0);
  }, [facts]);
  const [chosen, setChosen] = useState(0);
  const [layout, setLayout] = useState<PrintLayout | null>(null);
  const view = useRef<HTMLDivElement>(null);

  const product = products[chosen] ?? products[0];
  const row = product?.layouts.find((each) => each.layout === layout) ?? product?.layouts[0];
  const code = product?.code;
  const shown = row?.layout;

  // A new product slides in; a new layout only redraws its outline and unrolls its flat sheet again.
  const lastCode = useRef<string | undefined>(undefined);
  useEffect(() => {
    const host = view.current;
    if (!host || !code || window.matchMedia(REDUCED_MOTION).matches) return;
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (lastCode.current !== code) {
        timeline.fromTo(
          "[data-picture]",
          { opacity: 0, xPercent: 10, scale: 0.94, filter: "blur(10px)" },
          { opacity: 1, xPercent: 0, scale: 1, filter: "blur(0px)", duration: 0.55 },
        );
      }
      timeline.fromTo(
        "[data-outline]",
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" },
        "<0.15",
      );
      timeline.fromTo("[data-area]", { opacity: 0 }, { opacity: 1, duration: 0.3 }, "<0.4");
      timeline.fromTo(
        "[data-flat]",
        { scaleX: 0.08, opacity: 0, transformOrigin: "0% 50%" },
        { scaleX: 1, opacity: 1, duration: 0.6 },
        "<",
      );
      timeline.fromTo(
        "[data-fact]",
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.3, stagger: 0.06 },
        "<0.25",
      );
    }, host);
    lastCode.current = code;
    return () => context.revert();
  }, [code, shown]);

  if (!product || !row) return null;
  const area = PRINT_AREAS[product.shape][row.layout];
  const picture = PRODUCT_PICTURES[product.code];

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
            {picture ? <ShelfItem id={picture} alt={`${product.name}, chưa in`} /> : null}
            <svg viewBox="0 0 100 125" className={css.overlay} aria-hidden>
              <path data-area d={area.on} className={css.area} />
              <path data-outline d={area.on} pathLength={1} className={css.outline} />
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
            <svg data-flat viewBox="0 0 100 60" aria-hidden>
              <path d={area.flat} className={css.flat} />
            </svg>
            <figcaption data-fact>
              Vùng in trải phẳng{area.back ? ", mặt trước và mặt sau" : ""}
            </figcaption>
          </figure>
          <dl className={css.facts}>
            <div data-fact>
              <dt>Bố cục</dt>
              <dd>{LAYOUT_NAMES[row.layout]}</dd>
            </div>
            <div data-fact>
              <dt>Cách in</dt>
              <dd>{row.methods.join(", ")}</dd>
            </div>
          </dl>
          <SectionLink href={LANDING_LINKS.products} className="mt-auto pt-8">
            Xem sản phẩm nhận in
          </SectionLink>
        </div>
      </div>
    </LandingSection>
  );
}
