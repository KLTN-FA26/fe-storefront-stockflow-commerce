import { cn } from "@/lib/cn";
import { RETURN_FAULTS, type ReturnFault } from "@/content/pages/returns";

import { contentContainer } from "./page-frame";
import { ProductFigure } from "./product-figure";
import { ContentLink } from "./rich-text";

const HEIGHT = "h-[clamp(17rem,42svh,32rem)]";

/** The same cup, each time with the one thing that went wrong: that is all that differs between them. */
function Fault({ code }: { code: ReturnFault["code"] }) {
  if (code === "WRONG_ITEM") return <ProductFigure code="CUP_PP" alt="" className={HEIGHT} />;
  return (
    <ProductFigure
      code="CUP_KRAFT"
      alt=""
      className={HEIGHT}
      damage={code === "DAMAGED" ? "dented" : "slipped"}
    />
  );
}

/** The place of a cup that did not come. */
function EmptyPlace() {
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

/** What may be returned, shown: a print that slipped, a crushed cup, another product. A missing one stands apart. */
export function ReturnFaults() {
  const { title, note, items, shortfall } = RETURN_FAULTS;
  return (
    <section
      data-stop=""
      aria-labelledby="loi-duoc-tra"
      className="bg-stock-paper text-stock-ink overflow-x-clip"
    >
      <div className={cn(contentContainer, "py-14")}>
        <div className="flex items-baseline justify-between gap-x-10">
          <h2 id="loi-duoc-tra" className="heading-page text-chapter">
            {title}
          </h2>
          <p className="text-lead">{note}</p>
        </div>
        <div className="mt-12 grid grid-cols-[3fr_1fr] gap-x-12">
          <div>
            <ul className="border-stock-ink/30 grid grid-cols-3 border-b">
              {items.map((fault) => (
                <li key={fault.code} className="flex justify-center">
                  <Fault code={fault.code} />
                </li>
              ))}
            </ul>
            <ul className="mt-5 grid grid-cols-3 text-center">
              {items.map((fault) => (
                <li key={fault.code} className="text-sub font-semibold">
                  {fault.name}
                </li>
              ))}
            </ul>
          </div>
          <div className="border-stock-ink/30 border-l pl-12">
            <div className="flex justify-center">
              <EmptyPlace />
            </div>
            <p className="text-sub mt-5 text-center font-semibold whitespace-nowrap">
              <ContentLink href={shortfall.href} plain>
                {shortfall.name}
              </ContentLink>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
