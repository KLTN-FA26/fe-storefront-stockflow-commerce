import { CustomerOnly, VisitorOnly } from "@/components/storefront/shell/session-view";
import { PRODUCTS, type PriceTerm } from "@/content/pages/products";
import { cn } from "@/lib/cn";

import { contentContainer, UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";

const { price, models, updated } = PRODUCTS;
const SAID = { "=": "bằng", "×": "nhân", "+": "cộng" } as const;

/** As large as the widest row of two terms allows. */
const large =
  "heading-page text-[length:max(1.5rem,calc(3.9*var(--u)))] leading-[1.15] lg:whitespace-nowrap";

function Term({ sign, term, note }: PriceTerm) {
  if (!sign) return <li className={cn("col-span-full", large)}>{term}</li>;
  return (
    // The second of a row keeps a little more away from the first than its own sign does from it.
    <li className="col-span-2 grid grid-cols-subgrid content-start lg:odd:pl-[calc(1.2*var(--u))]">
      <span className={cn("text-print-pale", large)}>
        <span aria-hidden="true">{sign}</span>
        <span className="sr-only">{SAID[sign]} </span>
      </span>
      <span className={large}>{term}</span>
      {note ? <span className="text-read text-ink-secondary col-start-2">{note}</span> : null}
    </li>
  );
}

/**
 * What a price is made of, as the one sum it is: cartons times their price, and what a quote adds to it. In a low window
 * under the two rows of a customer's header its margins give way, so that the last line still stands in the window.
 */
export function PriceSum() {
  return (
    <section
      id={price.id}
      aria-labelledby={`${price.id}-title`}
      data-stop=""
      className="page-screen flex scroll-mt-[var(--header-h)] flex-col"
    >
      <div
        className={cn(
          contentContainer,
          "flex flex-1 flex-col py-10 [@media(max-height:49rem)]:pt-6 [@media(max-height:49rem)]:pb-2",
        )}
      >
        <h2 id={`${price.id}-title`} className="text-support font-semibold">
          {price.title}
        </h2>
        <ul className="my-auto grid grid-cols-[auto_1fr] gap-x-[calc(1.1*var(--u))] gap-y-[calc(1.6*var(--u))] py-6 lg:grid-cols-[auto_auto_auto_1fr] [@media(max-height:49rem)]:gap-y-[calc(1.2*var(--u))] [@media(max-height:49rem)]:py-3">
          {price.terms.map((term) => (
            <Term key={term.term} {...term} />
          ))}
        </ul>
      </div>
      <div
        className={cn(
          contentContainer,
          "text-support flex items-end justify-between gap-12 pb-10 [@media(max-height:49rem)]:pb-6",
        )}
      >
        <div className="space-y-1">
          <p>
            <RichText text={price.market} />
          </p>
          <div id={models.id} className="scroll-mt-[var(--header-h)]">
            <CustomerOnly>
              <p>
                <RichText text={models.customer} />
              </p>
            </CustomerOnly>
            <VisitorOnly>
              <p>
                <RichText text={models.visitor} />
              </p>
            </VisitorOnly>
          </div>
        </div>
        <UpdatedLine date={updated} className="shrink-0" />
      </div>
    </section>
  );
}
