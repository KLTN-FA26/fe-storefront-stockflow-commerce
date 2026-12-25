"use client";

import { type CSSProperties, useId } from "react";

import { cn } from "@/lib/cn";

import { emsOf, isStacked } from "../ems";
import { DEFAULT_NAME, INKS } from "./cup-demo-artwork";
import css from "./hero.module.css";
import { limitOf, NameInput } from "./name-input";
import { useShopName } from "./shop-name";

/**
 * The page's title and the visitor's name in it, which is a field: a click selects it, so typing replaces it; left
 * empty, it is the default name again. The name is always one line, smaller the longer it is (`--ems`). What is read is
 * the title's own text: the field over it is clear, for a field cuts off stacked marks and a letter's last stroke.
 */
export function NameHeadline({ lead }: { lead: string }) {
  const { name, setName } = useShopName();
  const field = useId();
  const note = useId();
  return (
    <div
      data-body
      data-stacked={isStacked(name)}
      className={css.headline}
      style={{ "--ems": Math.max(1, emsOf(name)).toFixed(2) } as CSSProperties}
    >
      <h1>
        <span className={css.lead}>{lead} </span>
        <span className={css.name}>{name}</span>
      </h1>
      <NameInput id={field} aria-describedby={note} name={name} onName={setName} />
      <label
        htmlFor={field}
        data-typed={name !== DEFAULT_NAME || undefined}
        className={cn("text-support", css.hint)}
      >
        Nhập tên thương hiệu
      </label>
      <span id={note} className="sr-only">
        Tên này được in trên ly và các sản phẩm của trang này.
      </span>
      <span aria-live="polite" className={cn("text-support", css.limit)}>
        {limitOf(name)}
      </span>
    </div>
  );
}

/** The inks as a row of discs, each in its two colours; only the picked one is named. */
export function InkCard() {
  const { picked, setInk } = useShopName();
  const group = useId();
  return (
    <fieldset data-body className={cn("text-support", css.inks)}>
      <legend className="sr-only">Màu mực in</legend>
      {INKS.map((ink) => (
        <input
          key={ink.name}
          type="radio"
          name={group}
          value={ink.name}
          aria-label={ink.name}
          title={ink.name}
          checked={ink.name === picked}
          onChange={() => setInk(ink.name)}
          style={{ "--one": ink.colour, "--two": ink.second } as CSSProperties}
        />
      ))}
      <span aria-hidden>{picked}</span>
    </fieldset>
  );
}
