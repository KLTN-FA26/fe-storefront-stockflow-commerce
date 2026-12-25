import Link from "next/link";

import { DeskSection } from "@/components/storefront/desk/desk-page";
import { SITE_PAGES } from "@/constants/site-pages";

/** A print method of the variant and what it asks for, in words. */
export interface PrintTerm {
  code: string;
  name: string;
  quantity: string | null;
  days: string | null;
}

/** What the print configuration says of one variant. */
export interface VariantPrint {
  terms: readonly PrintTerm[];
  /** The fewest pieces any of its methods is worth setting up for. */
  least: number | null;
  /** What the figures are worth: indicative, the quote decides. */
  note: string;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/**
 * By which methods this variant is printed and how long each takes, a line for each, and what the figures are worth. The
 * least worth ordering is on the cover; it is said here only where the methods differ in it.
 */
export function PrintTerms({ terms, note }: Pick<VariantPrint, "terms" | "note">) {
  const differ = new Set(terms.map(({ quantity }) => quantity)).size > 1;
  return (
    <DeskSection id="print-terms-title" title="Công nghệ in">
      <ul className="text-read space-y-1.5 tabular-nums">
        {terms.map(({ code, name, quantity, days }) => (
          <li key={code}>
            <span className="font-semibold">{name}</span>
            {[differ && quantity ? `nên đặt ${lower(quantity)}` : null, days ? lower(days) : null]
              .filter(Boolean)
              .map((said) => `, ${said}`)
              .join("")}
          </li>
        ))}
      </ul>
      <p className="text-note text-ink-secondary mt-4 max-w-[44em] text-pretty">
        {note}{" "}
        <Link
          href={SITE_PAGES.printMethods.href}
          className="text-ink-primary font-semibold whitespace-nowrap underline underline-offset-4"
        >
          So sánh các công nghệ in
        </Link>
      </p>
    </DeskSection>
  );
}
