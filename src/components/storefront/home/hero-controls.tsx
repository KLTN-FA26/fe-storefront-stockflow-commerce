"use client";

import { useId, useLayoutEffect, useRef } from "react";

import { DEFAULT_NAME, INKS, NAME_MAX, SEASONAL } from "./cup-demo-artwork";
import { useShopName } from "./shop-name";
import css from "./hero.module.css";

/** Letters with two marks above them: they need more room over the line. */
const STACKED = /[ấầẩẫắằẳẵếềểễốồổỗ]/i;

/** What of a text fits on the cup: one letter too many changes nothing, a longer text ends with its last whole word. */
function shortened(text: string, before: string) {
  if (text.length <= NAME_MAX) return text;
  if (text.length === before.length + 1) return before;
  const cut = text.slice(0, NAME_MAX + 1);
  const end = cut.lastIndexOf(" ");
  return end > 0 ? cut.slice(0, end).trimEnd() : text.slice(0, NAME_MAX);
}

/**
 * The visitor's name as the headline itself: a field exactly as wide as what is in it, as large as its box allows.
 * A click selects it, so typing replaces it; left empty, it is the default name again.
 * What is read is the span under the field, which clips nothing; a field cuts off stacked marks and an italic's last
 * stroke.
 */
export function NameHeadline() {
  const { name, setName } = useShopName();
  const line = useRef<HTMLSpanElement>(null);
  const field = useId();
  const note = useId();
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
          id={field}
          aria-label="Tên thương hiệu in trên ly, có thể nhập để thay đổi"
          value={name}
          aria-describedby={note}
          autoComplete="off"
          spellCheck={false}
          size={1}
          onFocus={(event) => event.target.select()}
          // The first press selects it all; left to the browser, letting go would put the caret where it landed.
          onMouseDown={(event) => {
            if (document.activeElement === event.currentTarget) return;
            event.preventDefault();
            event.currentTarget.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            if (event.key !== "Escape") return;
            setName(DEFAULT_NAME);
            event.currentTarget.blur();
          }}
          onBlur={() => {
            if (!name.trim()) setName(DEFAULT_NAME);
          }}
          onChange={(event) => setName(shortened(event.target.value, name))}
        />
      </span>
      {name === DEFAULT_NAME ? (
        <label htmlFor={field} className={css.hint}>
          Nhập tên thương hiệu
        </label>
      ) : null}
      <span id={note} aria-live="polite" className={css.limit}>
        {name.length >= NAME_MAX - 3 ? `Tối đa ${NAME_MAX} ký tự` : ""}
      </span>
    </span>
  );
}

/** The inks in one row under the name: the other half of the same control. */
export function InkCard() {
  const { picked, setInk } = useShopName();
  return (
    <fieldset data-body className={css.inks}>
      <legend className="sr-only">Màu mực in</legend>
      {INKS.map((item, index) => (
        <button
          key={item.name}
          type="button"
          data-ink=""
          aria-pressed={item.name === picked}
          // The season's own stand a little apart from those of every day.
          data-last-of-season={index === SEASONAL - 1 || undefined}
          onClick={() => setInk(item.name)}
        >
          <span
            style={{
              background: `linear-gradient(115deg, ${item.colour} 62%, ${item.second} 62%)`,
            }}
          />
          {item.name}
        </button>
      ))}
    </fieldset>
  );
}
