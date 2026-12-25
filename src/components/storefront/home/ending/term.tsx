import { cn } from "@/lib/cn";

import { IntentLink } from "../../intent-link";
import type { TermsRow } from "../data/landing-facts";
import css from "./term.module.css";

export const underlined = "m-link underline decoration-1 underline-offset-[0.22em]";

/**
 * One figure in the band, and under it what it is and under which condition; the whole of it leads to its page. `above`:
 * it stands in the hill, over another that holds from the same moment.
 */
export function Term({
  figure,
  unit,
  name,
  text,
  href,
  above,
}: TermsRow & {
  above: boolean;
}) {
  return (
    <div className={cn(css.term, above && css.above)}>
      <dt>
        <IntentLink href={href} className={cn("heading-page text-section", underlined, css.whole)}>
          {name}
        </IntentLink>{" "}
        <span className={css.figure}>
          {figure}
          {unit ? <span> {unit}</span> : null}
        </span>
      </dt>
      <dd className="text-read">{text}</dd>
    </div>
  );
}
