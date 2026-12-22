import { FACTS } from "@/content/facts";
import { SHORTFALL } from "@/content/pages/returns";

/** One delivery drawn as its cartons: 20 of them, so that the one missing is the share the contract lets go. */
const CARTONS = 20;

/** What the tolerance means in cartons, and what happens on either side of it. */
export function ShortfallFigure() {
  const missing = Math.floor((CARTONS * FACTS.tolerancePercent) / 100);
  return (
    <figure className="mb-8">
      <div aria-hidden="true" className="m-scene grid grid-cols-10 gap-2">
        {Array.from({ length: CARTONS }, (_, index) =>
          index < CARTONS - missing ? (
            <span
              key={index}
              className="m-rest bg-stock-kraft relative aspect-[5/4]"
              style={{ ["--i" as string]: index }}
            >
              <span className="bg-stock-white absolute right-[12%] bottom-[14%] h-[30%] w-[34%]" />
              <span className="bg-print-coffee/35 absolute inset-x-0 top-[22%] h-[7%]" />
            </span>
          ) : (
            <span key={index} className="border-accent aspect-[5/4] border-2 border-dashed" />
          ),
        )}
      </div>
      <figcaption className="text-ink-secondary mt-3 text-[0.9375rem] leading-6">
        {SHORTFALL.example(CARTONS, missing)}
      </figcaption>
    </figure>
  );
}
