import { cn } from "@/lib/cn";
import { RETURN_FAULTS, type ReturnFault } from "@/content/pages/returns";

import { contentContainer } from "./page-frame";
import { ProductFigure } from "./product-figure";
import { ContentLink } from "./rich-text";

import type { CSSProperties } from "react";

const HEIGHT = "h-[17rem]";

/** The wall of the kraft cup on its photograph: a print that slipped still ends where the paper does. */
const WALL = "polygon(21% 26%, 78% 26%, 70% 87%, 29% 87%)";

const vars = (values: Record<`--${string}`, string | number>) => values as CSSProperties;

/** The cup that was ordered, going as the fault happens. */
function Ordered({ to = {} }: { to?: Record<`--${string}`, string | number> }) {
  return (
    <span aria-hidden="true" className="m-happen-gone absolute inset-0 opacity-0" style={vars(to)}>
      <ProductFigure code="CUP_KRAFT" alt="" className={HEIGHT} />
    </span>
  );
}

/**
 * The same cup four times, each with the one thing that went wrong. All four stand there whole; as the row comes up,
 * one after another, the print slips, the wall gives, another product takes the place, the place is left empty.
 */
function Fault({ code }: { code: ReturnFault["code"] }) {
  if (code === "MISSING") {
    return (
      <span className="relative block">
        <ProductFigure code="CUP_KRAFT" alt="" className={cn(HEIGHT, "invisible")} />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="m-happen-here absolute inset-0 size-full overflow-visible"
        >
          <path
            d="M1 6 Q1 1 50 1 Q99 1 99 6 Q99 9 95 10 L83 97 Q50 101 17 97 L5 10 Q1 9 1 6 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="6 5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <Ordered to={{ "--to-y": "-5rem" }} />
      </span>
    );
  }
  if (code === "WRONG_ITEM") {
    return (
      <span className="relative block">
        <span className="m-happen-here block" style={vars({ "--from-x": "5rem" })}>
          <ProductFigure code="CUP_PP" alt="" className={HEIGHT} />
        </span>
        <Ordered to={{ "--to-x": "-5rem" }} />
      </span>
    );
  }
  if (code === "DAMAGED") {
    return (
      <span className="relative block">
        <ProductFigure
          code="CUP_KRAFT"
          alt=""
          className={HEIGHT}
          src="/print/cup-kraft-dented.webp"
        />
        <Ordered />
      </span>
    );
  }
  return (
    <ProductFigure
      code="CUP_KRAFT"
      alt=""
      className={HEIGHT}
      slipped={{ wall: WALL, by: { rotate: "-14deg", translate: "13% 6%" } }}
    />
  );
}

/** What may be returned, shown: a print that slipped, a crushed cup, another product, an empty place. */
export function ReturnFaults() {
  const { title, note, items } = RETURN_FAULTS;
  return (
    <section aria-labelledby="loi-duoc-tra" className="bg-stock-paper text-stock-ink">
      <div className={cn(contentContainer, "pt-16 pb-14")}>
        <div className="flex items-baseline justify-between gap-x-10">
          <h2 id="loi-duoc-tra" className="heading-serif text-[2.875rem] leading-[3.375rem]">
            {title}
          </h2>
          <p className="text-lead">{note}</p>
        </div>
        <ul className="m-scene border-stock-ink/30 mt-12 grid grid-cols-4 border-b">
          {items.map((fault, index) => (
            <li key={fault.code} className="flex justify-center" style={vars({ "--i": index })}>
              <Fault code={fault.code} />
            </li>
          ))}
        </ul>
        <ul className="mt-5 grid grid-cols-4 text-center">
          {items.map((fault) => (
            <li key={fault.code} className="text-lg font-semibold">
              {"href" in fault ? (
                <ContentLink href={fault.href} plain>
                  {fault.name}
                </ContentLink>
              ) : (
                fault.name
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
