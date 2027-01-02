import type { CSSProperties } from "react";

import { onTone } from "@/constants/tones";
import { FAQ } from "@/content/pages/faq";
import { cn } from "@/lib/cn";

import { contentContainer } from "../../content/page-frame";
import { IntentLink } from "../../intent-link";
import { LANDING_LINKS, TERMS_LEDGER } from "../data/landing-facts";
import { Fields } from "./fields";
import { ORDER_BAND, STRETCHES } from "./order-band";
import { Term, underlined } from "./term";
import css from "./terms.module.css";

/** White paper, and all on it in the ink of the visitor's own cup, as the page ends (closing.tsx). */
const WHITE = onTone("white");
const inInk = { ...WHITE.style, "--ink-primary": "var(--tried-ink)" } as CSSProperties;

const STAGES = [...new Set(TERMS_LEDGER.map((row) => row.from))];
const ANSWERS = FAQ.groups.reduce((count, group) => count + group.items.length, 0);

const COLUMNS = {
  "--one": `${STRETCHES[1]}%`,
  "--two": `${STRETCHES[2] - STRETCHES[1]}%`,
} as CSSProperties;

/**
 * What the contract says by default, each where on the order's way it holds. The order's time
 * is a band in the ink of the visitor's cup.
 */
export function Terms() {
  return (
    <section
      {...WHITE}
      style={inInk}
      aria-labelledby="terms-title"
      className={cn("bg-bg-surface text-ink-primary", css.terms)}
    >
      <div className={cn(contentContainer, css.column)}>
        <h2 id="terms-title" className="heading-page text-chapter">
          Điều khoản mặc định trong hợp đồng
        </h2>
        <p className="text-read mt-2">Mức áp dụng cho từng đơn hàng được ghi trong hợp đồng.</p>
        <div className={css.time}>
          <div className={css.order}>
            <svg
              aria-hidden="true"
              viewBox={ORDER_BAND.viewBox}
              preserveAspectRatio="none"
              className={css.band}
              style={ORDER_BAND.place}
            >
              <Fields className={css.paper} paths={ORDER_BAND.paper} />
              <Fields className={css.ink} paths={ORDER_BAND.seams} />
            </svg>
            <ol className={css.stretches} style={COLUMNS}>
              {STAGES.map((stage) => (
                <li key={stage}>
                  <h3 className="text-support">{stage}</h3>
                  <dl>
                    {TERMS_LEDGER.filter((row) => row.from === stage).map((row, place, rows) => (
                      <Term key={row.name} {...row} above={place < rows.length - 1} />
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
            <p className={cn("text-read", css.more)}>
              <IntentLink href={LANDING_LINKS.faq} className={cn("font-semibold", underlined)}>
                Câu hỏi khác
              </IntentLink>{" "}
              <span>{ANSWERS} câu trả lời</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
