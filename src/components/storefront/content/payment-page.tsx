import { cn } from "@/lib/cn";
import { PAYMENT, PAYMENT_OPENING } from "@/content/pages/payment";

import { Opening, openingTitle } from "./opening";
import { ReadingStretch, ClosingLinks } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { RichText } from "./rich-text";
import { TransferFigure } from "./transfer-figure";

/** Half of a row of holes, along the edge a slip was torn at. */
function Holes({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-y-0 w-1 bg-[radial-gradient(circle,var(--stock-kraft)_3.5px,transparent_4px)] bg-[length:8px_16px]",
        className,
      )}
    />
  );
}

/**
 * The payment page: one slip for the whole order, perforated into the three moments it is paid at. The parts are of
 * one width, since their shares are in the contract; the last one is torn off along its holes and lies apart, because
 * not every contract has it.
 */
export function PaymentPage() {
  const { key, summary, title, updated } = PAYMENT;
  return (
    <div data-ground="coffee" className="bg-bg-surface text-ink-primary">
      <Opening
        id={key?.id ?? "cac-dot"}
        ground="bg-stock-kraft text-stock-ink [--accent:var(--stock-ink)]"
        className="flex flex-col-reverse justify-between pb-10"
      >
        <div className="grid grid-cols-12 items-end gap-x-6 pt-8">
          <h1 className={cn(openingTitle, "text-page-title col-span-4 whitespace-nowrap")}>
            {title}
          </h1>
          <div className="col-span-8 max-w-[46rem] space-y-2 pb-2">
            <p className="text-lead text-pretty">{summary[0]}</p>
            <p className="text-support text-pretty">{key?.foot}</p>
          </div>
        </div>
        <ol className="grid grid-cols-3 [filter:drop-shadow(var(--sh-leaf))]">
          {key?.items.map((item, index) => (
            <li
              key={item.label}
              className={cn(
                "bg-stock-white flex h-[clamp(23.5rem,calc(100svh-var(--header-h)-16rem),38rem)] flex-col pt-10 pb-8 last:mt-0 last:ml-4 last:origin-top-left last:rotate-[1.6deg]",
                index === 2 && "m-torn relative",
                index === 1 && "border-stock-kraft relative border-l-[0.5rem] border-dotted",
              )}
            >
              {index === 1 ? <Holes className="right-0 bg-[position:4px_0]" /> : null}
              {index === 2 ? <Holes className="left-0 bg-[position:-4px_0]" /> : null}
              <p
                className={cn(
                  "border-stock-ink text-support h-9 border-b px-8",
                  index === 0 && "font-semibold",
                )}
              >
                {PAYMENT_OPENING.strip[index]}
              </p>
              <p className="text-sub mt-6 px-8 font-semibold">{item.label}</p>
              <p className="heading-page mt-1 px-8 text-[length:calc(2.25*var(--u))] leading-[calc(2.67*var(--u))]">
                {item.value}
              </p>
              {item.note ? (
                <p className="text-support mt-auto px-8 text-pretty">
                  <RichText text={item.note} />
                </p>
              ) : null}
            </li>
          ))}
        </ol>
      </Opening>
      <ReadingStretch>
        <ReadingBody content={PAYMENT} figures={{ transfer: <TransferFigure /> }} />
      </ReadingStretch>
      <ClosingLinks links={PAYMENT.related} updated={updated} />
    </div>
  );
}
