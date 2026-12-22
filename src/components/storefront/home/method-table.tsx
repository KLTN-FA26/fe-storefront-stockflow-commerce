"use client";

import Image from "next/image";
import { useState } from "react";

import { PRINT_METHODS, type MethodProcess } from "@/content/pages/print-methods";
import { cn } from "@/lib/cn";

import { LANDING_LINKS } from "./data/landing-facts";
import { hasEvery, type PrintFacts } from "./data/print-facts";
import css from "./method-table.module.css";
import { column, focusRing, LandingSection, SectionLink, SectionTitle } from "./section";
import { serif } from "./type";

const whole = new Intl.NumberFormat("vi-VN");

/** The one drawing as each method prints it: the same picture in the same place, so their quarters join. */
const DRAWN: Readonly<Record<MethodProcess, string>> = {
  SCREEN: "/print/mark-screen.webp",
  DRY_OFFSET: "/print/mark-dry-offset.webp",
  OFFSET: "/print/mark-offset.webp",
  FLEXO: "/print/mark-flexo.webp",
};

const COUNTED = ["", "một", "hai", "ba", "bốn"];

/**
 * One orange, a quarter of it by each print method, so the difference is seen before it is read; pointing at a method
 * or pressing it prints the whole orange that way. What a method suits is its own page's words. The figures are the
 * system's print configuration (`print-facts.ts`) and are there only when it answers; quantity and days only when
 * every method declares them. A method the configuration no longer has is left out.
 */
export function MethodTable({ facts }: { facts: PrintFacts | null }) {
  const [pressed, setPressed] = useState<MethodProcess | null>(null);
  const [pointed, setPointed] = useState<MethodProcess | null>(null);
  const known = facts?.methods ?? [];
  const withQuantity = hasEvery(known, "minQuantity");
  const withDays = hasEvery(known, "leadTimeDays");
  const methods = PRINT_METHODS.methods.flatMap((words, corner) => {
    const fact = known.find((each) => each.code === words.code);
    return known.length === 0 || fact ? [{ ...words, corner, fact }] : [];
  });
  if (methods.length === 0) return null;
  const shown = pointed ?? pressed;

  return (
    <LandingSection labelledBy="methods-title" className="bg-stock-paper text-stock-ink">
      <div className={cn(column, css.scene)}>
        <SectionTitle id="methods-title" className={css.title}>
          Một quả cam, {COUNTED[methods.length]} cách in
        </SectionTitle>

        <div
          role="img"
          aria-label="Cùng một quả cam vẽ phóng to, mỗi phần in theo một cách"
          className={css.fruit}
        >
          {methods.map(({ code, corner }) => (
            <span
              key={code}
              className={css.print}
              data-corner={corner}
              data-whole={shown === code || undefined}
            >
              <Image src={DRAWN[code]} alt="" fill sizes="(min-height: 60rem) 52rem, 36rem" />
            </span>
          ))}
          {methods.map(({ code, corner }) => (
            <span
              key={code}
              className={css.quarter}
              data-corner={corner}
              onClick={() => setPressed(pressed === code ? null : code)}
            />
          ))}
        </div>

        <ul className="contents">
          {methods.map(({ code, corner, name, how, suits, fact }) => (
            <li key={code} data-corner={corner} className={css.method}>
              <button
                type="button"
                aria-pressed={pressed === code}
                aria-label={`${name}: xem cả quả cam in cách này`}
                className={cn(css.name, serif.className, focusRing)}
                onClick={() => setPressed(pressed === code ? null : code)}
                onPointerEnter={(event) => event.pointerType === "mouse" && setPointed(code)}
                onPointerLeave={() => setPointed(null)}
              >
                {name}
              </button>
              <p>{suits}</p>
              {fact ? (
                <p className={css.facts}>
                  Tối đa {fact.maxColours} màu, {fact.whiteInk ? "có" : "không có"} mực trắng.
                  {withQuantity || withDays ? <br /> : null}
                  {withQuantity ? `Thường từ ${whole.format(fact.minQuantity ?? 0)} cái` : null}
                  {withQuantity && withDays ? ", in " : null}
                  {withDays ? `${withQuantity ? "" : "In "}khoảng ${fact.leadTimeDays} ngày` : null}
                  {withQuantity || withDays ? "." : null}
                </p>
              ) : (
                <p className={css.facts}>{how}</p>
              )}
            </li>
          ))}
        </ul>

        <SectionLink href={LANDING_LINKS.printMethods} className={css.link!}>
          Xem chi tiết từng cách in
        </SectionLink>
        <p className={css.note}>
          Hình vẽ phóng to, không phải bản in thật.
          {withQuantity || withDays ? " Số lượng và số ngày chỉ để tham khảo." : null}
        </p>
      </div>
    </LandingSection>
  );
}
