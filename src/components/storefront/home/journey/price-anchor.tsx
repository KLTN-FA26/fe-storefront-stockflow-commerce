"use client";

import { type CSSProperties, useEffect, useRef } from "react";

import css from "./journey.module.css";
import { placeAt, STOPS } from "./reel";

const toHeading = () => document.getElementById("price-title")?.focus({ preventScroll: true });

/**
 * Where a link to the market's prices leads. Their heading, which stands in the film, then has the focus: at once, or,
 * where such a link has opened the page, as soon as it is decided how the page is shown (`live`).
 */
export function PriceAnchor({ live }: { live: boolean | null }) {
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement === anchor.current) toHeading();
  }, [live]);
  return (
    <div
      ref={anchor}
      id="gia-thi-truong"
      tabIndex={-1}
      className={css.price}
      style={{ "--at": STOPS[placeAt("price").index] } as CSSProperties}
      onFocus={toHeading}
    />
  );
}
