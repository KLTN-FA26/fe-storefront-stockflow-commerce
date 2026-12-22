"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";

import { useSignedIn } from "@/lib/auth/use-signed-in";

import { DEFAULT_NAME, INKS, NAME_MAX } from "./cup-demo-artwork";
import { useShopName } from "./shop-name";
import { quoteTarget } from "./stage/quote-target";
import css from "./hero.module.css";

/** Letters with two marks above them: they need more room over the line. */
const STACKED = /[ấầẩẫắằẳẵếềểễốồổỗ]/i;

/**
 * The visitor's name as the headline itself: a field exactly as wide as what is in it, as large as its box allows.
 * A click selects it, so typing replaces it; left empty, it is the default name again.
 * What is read is the span under the field, which clips nothing; a field cuts off stacked marks and an italic's last
 * stroke.
 */
export function NameHeadline() {
  const { name, setName } = useShopName();
  const line = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = line.current;
    const box = element?.parentElement;
    if (!element || !box) return;
    const fit = () => {
      element.style.fontSize = "";
      const wide = element.offsetWidth;
      if (wide > box.clientWidth)
        element.style.fontSize = `${(parseFloat(getComputedStyle(element).fontSize) * box.clientWidth) / wide}px`;
    };
    fit();
    const watcher = new ResizeObserver(fit);
    watcher.observe(box);
    void document.fonts.ready.then(fit);
    return () => watcher.disconnect();
  }, [name]);
  return (
    <span className={css.nameBox} data-stacked={STACKED.test(name)}>
      <span ref={line} className={css.name}>
        <span aria-hidden className={css.nameRead}>
          {name}
        </span>
        <input
          aria-label="Gõ tên quán của bạn"
          value={name}
          maxLength={NAME_MAX}
          autoComplete="off"
          spellCheck={false}
          size={1}
          onFocus={(event) => event.target.select()}
          onBlur={() => {
            if (!name.trim()) setName(DEFAULT_NAME);
          }}
          onChange={(event) => setName(event.target.value)}
        />
      </span>
      {name === DEFAULT_NAME ? (
        <span aria-hidden className={css.hint}>
          Bấm để gõ tên quán
        </span>
      ) : null}
    </span>
  );
}

/** The inks in one row under the name: the other half of the same control. */
export function InkCard() {
  const { swatch, setSwatch } = useShopName();
  return (
    <fieldset data-body className={css.inks}>
      <legend className="sr-only">Mực in</legend>
      {INKS.map((item, index) => (
        <button
          key={item.name}
          type="button"
          aria-pressed={index === swatch}
          onClick={() => setSwatch(index)}
        >
          <span style={{ backgroundColor: item.colour }} />
          {item.name}
        </button>
      ))}
    </fieldset>
  );
}

/**
 * "Yêu cầu báo giá": the label never changes; the target is the account request until the browser knows the visitor
 * is a signed-in customer.
 */
export function QuoteLink({ className, children }: { className?: string; children: string }) {
  const signedIn = useSignedIn();
  return (
    <Link href={quoteTarget(signedIn)} className={className}>
      {children}
    </Link>
  );
}
