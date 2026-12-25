import { TERMS, type Blank } from "@/content/pages/terms";
import { cn } from "@/lib/cn";

import { IntentLink } from "../../intent-link";
import { Opening } from "../opening";

import css from "./defaults.module.css";

import type { CSSProperties } from "react";

const { title, defaults } = TERMS;
const BLANKS = defaults.text.filter((part): part is Blank => typeof part !== "string");

/**
 * What every contract carries unless it says otherwise, as the one sentence after the other a contract is made of, and
 * as large as the window. Its values stand on the lines a form leaves open for them and are written in as the page
 * opens; each leads to the rule it belongs to.
 */
export function Defaults() {
  return (
    <Opening id="tom-tat" tone="coffee" className={cn(css.sheet)}>
      <h1 className="heading-page text-chapter">{title}</h1>
      <section id={defaults.id} aria-labelledby={`${defaults.id}-ten`}>
        <h2 id={`${defaults.id}-ten`} className="sr-only">
          {defaults.title}
        </h2>
        <p className={css.clause}>
          {defaults.text.map((part) =>
            typeof part === "string" ? (
              part
            ) : (
              <IntentLink
                key={part.href}
                href={part.href}
                title={part.rule}
                className={cn("text-print-pale", css.blank)}
                style={{ "--turn": BLANKS.indexOf(part) } as CSSProperties}
              >
                <span className={css.value}>{part.value}</span>
              </IntentLink>
            ),
          )}
        </p>
      </section>
      <p className="text-lead text-pretty">{defaults.foot}</p>
    </Opening>
  );
}
