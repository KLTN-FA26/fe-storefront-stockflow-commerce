"use client";

import { type CSSProperties, useEffect, useId, useState } from "react";

import { emsOf } from "@/components/storefront/ems";
import { INKS } from "@/components/storefront/home/cup-demo-artwork";
import { limitOf, NameInput } from "@/components/storefront/home/name-input";
import { tryPrint, useTriedPrint } from "@/components/storefront/home/tried-print";
import { PRODUCTS } from "@/content/pages/products";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { makeReady, warm } from "../product-gl/press";
import css from "./brand.module.css";
import { pickInk, useWorn } from "./worn";

const { brand } = PRODUCTS;
/** So long after the last change it is said to who does not see it: the last product is printed by then. */
const SETTLED = 1500;

function useSaid() {
  const { name, ink } = useWorn();
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!ink) return;
    const timer = window.setTimeout(
      () => setSaid(`Sáu sản phẩm in tên ${name}, màu ${ink.toLowerCase()}.`),
      SETTLED,
    );
    return () => window.clearTimeout(timer);
  }, [name, ink]);
  return said;
}

/** The name on the six products: a click selects it, so typing replaces it; left empty, it is the sample's again. */
function NameField() {
  const { name } = useTriedPrint();
  const hydrated = useHydrated();
  const id = useId();
  return (
    <div className={css.field} style={{ "--ems": emsOf(`${name} `).toFixed(2) } as CSSProperties}>
      <label htmlFor={id} className="text-support">
        {brand.name}
      </label>
      <div className={css.line}>
        <NameInput
          id={id}
          name={name}
          onName={(next) => tryPrint({ name: next })}
          aria-describedby={`${id}-note`}
          // The server cannot know a name typed on another page: until React does, the sample's is not shown in its place.
          className={cn("heading-page", !hydrated && "[[data-tried=own]_&]:invisible")}
        />
        {/* A caret at the end of the name, until the field has its own: it is there to be typed in. */}
        <span
          aria-hidden="true"
          className={cn("heading-page", !hydrated && "[[data-tried=own]_&]:invisible")}
        >
          {name}
        </span>
      </div>
      <span id={`${id}-note`} className="sr-only">
        {brand.note}
      </span>
      <span aria-live="polite" className="text-note absolute top-full right-0 pt-1">
        {limitOf(name)}
      </span>
    </div>
  );
}

/** The inks, a disc each in its two colours; none is picked while every product still shows its own. */
function InkPicker() {
  const { ink: picked } = useWorn();
  const group = useId();
  return (
    <fieldset className={css.inks}>
      <legend className="text-support">
        {brand.inks}
        {picked ? <span aria-hidden="true">: {picked.toLowerCase()}</span> : null}
      </legend>
      <div>
        {INKS.map((ink) => (
          <input
            key={ink.name}
            type="radio"
            name={group}
            value={ink.name}
            aria-label={ink.name}
            title={ink.name}
            checked={ink.name === picked}
            onChange={() => pickInk(ink.name)}
            style={{ "--one": ink.colour, "--two": ink.second } as CSSProperties}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** The visitor's own name and ink, which the six products are printed in. */
export function Brand() {
  const said = useSaid();
  useEffect(warm, []);
  return (
    <div className={css.brand} onPointerEnter={makeReady} onFocus={makeReady}>
      <NameField />
      <InkPicker />
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}
