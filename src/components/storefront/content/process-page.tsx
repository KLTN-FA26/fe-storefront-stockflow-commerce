import { onTone } from "@/constants/tones";
import { ORDER_PROCESS } from "@/content/pages/order-process";
import { cn } from "@/lib/cn";

import { PageEnding } from "./page-ending";
import { contentContainer, UpdatedLine } from "./page-frame";
import { Holds } from "./process/holds";
import { OpeningStage } from "./process/opening-stage";
import { Phase } from "./process/phase";
import css from "./process/windows.module.css";
import { HELD, HOLDS, WINDOW } from "./process/way";

/**
 * The process page: whose turn it is. One painted line runs from the first window to the last, on the customer's side
 * while the order waits for them and on the company's while it works, past the things an order is in the meantime. In the
 * last window it stops at whatever holds an order up.
 */
export function ProcessPage() {
  const { phases, holds, updated } = ORDER_PROCESS;
  return (
    <div data-ground="indigo" className="bg-bg-surface text-ink-primary">
      <div data-head="indigo" {...onTone("indigo")} className="bg-bg-surface text-ink-primary">
        <OpeningStage />
        {phases.map((phase, index) => (
          <Phase
            key={phase.title}
            index={index}
            from={1 + phases.slice(0, index).reduce((sum, { steps }) => sum + steps.length, 0)}
          />
        ))}
        <section
          id={holds.id}
          data-stop=""
          aria-labelledby="cham-title"
          className="page-screen relative grid scroll-mt-[var(--header-h)] overflow-clip"
        >
          <div className={cn(contentContainer, css.window, "relative block py-12 lg:py-0")}>
            <Holds
              title={holds.title}
              free={holds.free}
              hint={holds.hint}
              items={holds.items}
              at={HOLDS.at}
              parts={HELD.parts}
              bridges={HELD.bridges}
              viewBox={`0 0 ${WINDOW.wide} ${WINDOW.high}`}
            />
            <UpdatedLine
              date={updated}
              className="mt-8 lg:absolute lg:right-[calc(50%-40*var(--u))] lg:bottom-[3.5%] lg:mt-0"
            />
          </div>
        </section>
      </div>
      <PageEnding from="orderProcess" />
    </div>
  );
}
