import { FACTS } from "@/content/facts";
import { SHORTFALL } from "@/content/pages/returns";

/** One delivery drawn as its cartons, the missing ones as empty places. */
function Load({ cartons, missing }: { cartons: number; missing: number }) {
  return (
    <div aria-hidden="true" className="grid grid-cols-10 gap-1.5">
      {Array.from({ length: cartons }, (_, index) =>
        index < cartons - missing ? (
          <span key={index} className="bg-stock-kraft relative aspect-[5/4]">
            <span className="bg-stock-white absolute right-[12%] bottom-[14%] h-[30%] w-[34%]" />
            <span className="bg-print-coffee/35 absolute inset-x-0 top-[22%] h-[7%]" />
          </span>
        ) : (
          <span key={index} className="border-accent aspect-[5/4] border-2 border-dashed" />
        ),
      )}
    </div>
  );
}

/** What the tolerance means in cartons, on either side of it, and what is done in each case. */
export function ShortfallFigure() {
  const { cartons, example, cases } = SHORTFALL;
  const allowed = Math.floor((cartons * FACTS.tolerancePercent) / 100);
  return (
    <ul className="grid grid-cols-2 gap-x-14">
      {cases.map(({ title, over, then, text }) => {
        const missing = allowed + over;
        return (
          <li key={title}>
            <Load cartons={cartons} missing={missing} />
            <p className="text-note text-ink-secondary mt-3">{example(cartons, missing)}</p>
            <h3 className="heading-page text-section mt-5">
              {title}: <span className="text-accent">{then.toLocaleLowerCase("vi")}</span>
            </h3>
            <p className="text-read mt-2 text-pretty">{text}</p>
          </li>
        );
      })}
    </ul>
  );
}
