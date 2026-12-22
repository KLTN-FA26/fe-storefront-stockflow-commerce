import { cn } from "@/lib/cn";
import { RETURN_FAULTS, type ReturnFault } from "@/content/pages/returns";

import { contentContainer } from "./page-frame";
import { ProductFigure } from "./product-figure";
import { ContentLink } from "./rich-text";

const HEIGHT = "h-[17rem]";

/** The wall of the kraft cup on its photograph: a print that slipped still ends where the paper does. */
const WALL = "polygon(21% 26%, 78% 26%, 70% 87%, 29% 87%)";

/** The same cup four times, each with the one thing that went wrong. */
function Fault({ code }: { code: ReturnFault["code"] }) {
  if (code === "MISSING") {
    return (
      <span className="relative block">
        <ProductFigure code="CUP_KRAFT" alt="" className={cn(HEIGHT, "invisible")} />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 size-full overflow-visible"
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
      </span>
    );
  }
  if (code === "WRONG_ITEM") {
    return <ProductFigure code="CUP_PP" alt="" className={HEIGHT} />;
  }
  return (
    <ProductFigure
      code="CUP_KRAFT"
      alt=""
      className={HEIGHT}
      {...(code === "DAMAGED" ? { src: "/print/cup-kraft-dented.webp" } : {})}
      {...(code === "MISPRINT"
        ? { slipped: { wall: WALL, by: { rotate: "-14deg", translate: "13% 6%" } } }
        : {})}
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
        <ul className="border-stock-ink/30 mt-12 grid grid-cols-4 border-b">
          {items.map((fault) => (
            <li key={fault.code} className="flex justify-center">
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
