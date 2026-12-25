"use client";

import { type CSSProperties, useId } from "react";

import { onTone } from "@/constants/tones";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { contentContainer } from "../../content/page-frame";
import { cta } from "../../cta";
import { IntentLink } from "../../intent-link";
import { limitOf, NameInput } from "../name-input";
import { useShopName } from "../shop-name";
import { useTriedPrint } from "../tried-print";
import { chosenWords, closingFor } from "./closing-words";
import css from "./closing.module.css";
import { measured, reckoned } from "./name-line";

/** On paper, in the visitor's own ink. */
const PAPER = onTone("paper");
const inInk = { ...PAPER.style, "--ink-primary": "var(--tried-ink)" } as CSSProperties;

/**
 * The foot of the print, and of the page: the visitor's name on the bare paper under the hills, in capitals as on the
 * cup and as wide as the column. It is the field of the opening again: typed here, everything above follows. What is
 * read is the text itself; the field over it is clear, for a field cuts off stacked marks and a letter's last stroke.
 */
export function Closing() {
  const { title, body, primary, secondary } = closingFor(useSignedIn());
  const { name, setName, ink } = useShopName();
  const chosen = chosenWords(useTriedPrint());
  const field = useId();
  const note = useId();
  const capitals = name.toLocaleUpperCase("vi");
  // The ink is there once the face of the lettering is.
  const { wide, lead, over } = ink ? measured(capitals) : reckoned(capitals);
  return (
    <section
      data-head="paper"
      {...PAPER}
      style={inInk}
      aria-labelledby="closing-title"
      className={cn("page-closing bg-bg-surface text-ink-primary", css.closing)}
    >
      <div className={cn(contentContainer, css.column)}>
        <div
          className={css.name}
          style={
            {
              "--wide": wide.toFixed(3),
              "--lead": lead.toFixed(3),
              "--over": over.toFixed(3),
              "--gaps": Math.max(0, name.length - 1),
            } as CSSProperties
          }
        >
          <p aria-hidden="true">{capitals}</p>
          <NameInput id={field} aria-describedby={note} name={name} onName={setName} />
        </div>
        <div className={css.foot}>
          <div>
            <p className={cn("text-support", css.label)}>
              <label htmlFor={field} className="font-semibold">
                Nhập tên thương hiệu
              </label>
              <span aria-live="polite">{limitOf(name)}</span>
            </p>
            <p id={note} className="text-support">
              {chosen}
            </p>
          </div>
          <div className={css.offer}>
            <div>
              <h2 id="closing-title" className="text-support font-semibold">
                {title}
              </h2>
              <p className="text-support">{body}</p>
            </div>
            <div className={css.actions}>
              <IntentLink href={primary.href} className={cta({ size: "screen" })}>
                {primary.label}
              </IntentLink>
              {secondary ? (
                <IntentLink
                  href={secondary.href}
                  className={cta({ size: "screen", look: "outline" })}
                >
                  {secondary.label}
                </IntentLink>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
