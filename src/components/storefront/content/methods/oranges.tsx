import { cn } from "@/lib/cn";
import { PRINT_METHODS } from "@/content/pages/print-methods";

import { Opening, openingTitle } from "../opening";
import css from "./methods.module.css";
import { PrintMark } from "./print-mark";

/**
 * The opening of the print-method page: one picture, printed four ways and seen close, so the choice between flat
 * colour and tone is made by looking. The pictures are drawings of each process, not photographs; they are multiplied
 * onto the paper, which is the page's ground in both themes. They stand in the quarters of the window, over the
 * columns in which the next screen shows them near.
 */
export function Oranges() {
  const { title, summary, marks, methods } = PRINT_METHODS;
  return (
    <Opening
      tone="paper"
      className={cn(
        css.far,
        "flex max-w-none flex-col justify-between px-0 pt-[clamp(1.75rem,5svh,4rem)] pb-[clamp(1.25rem,3.5svh,2.5rem)] sm:px-0 lg:px-0",
      )}
    >
      <div className="text-center">
        <h1 className={openingTitle}>{title}</h1>
        <p className="text-lead mt-1 text-pretty">{summary}</p>
      </div>
      <ul className="grid grid-cols-4">
        {methods.map((method) => (
          <li key={method.code} className="text-center">
            <div className="mx-auto max-w-[min(100%-1.5rem,max(16rem,44svh))]">
              <PrintMark
                code={method.code}
                alt={`${marks.subject}, ${method.name.toLowerCase()}`}
              />
            </div>
            <div className={css.words}>
              <h2 className="heading-page text-section mt-2">{method.name}</h2>
              <p className="text-support mx-auto mt-0.5 max-w-[24rem] text-balance">
                {method.suits}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className={cn(css.words, "text-note text-center")}>{marks.note}</p>
    </Opening>
  );
}
