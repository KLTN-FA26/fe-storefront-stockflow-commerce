"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";

import { formatNumber } from "@/lib/format/number";

import type { MarketRange } from "../data/market-prices";
import css from "./price.module.css";

/** The two figures on their way from the last ones to these; a choice made meanwhile takes over from where they are. */
function useCounted({ low, high }: MarketRange): MarketRange {
  const [shown, setShown] = useState({ low, high });
  /** Its own pair: the tween writes into it. */
  const held = useRef({ low, high });
  useEffect(() => {
    const pair = held.current;
    if (pair.low === low && pair.high === high) return;
    const show = () => setShown({ low: Math.round(pair.low), high: Math.round(pair.high) });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tween = gsap.to(pair, {
      low,
      high,
      duration: still ? 0 : 0.45,
      ease: "power2.out",
      onUpdate: show,
      onComplete: show,
    });
    return () => void tween.kill();
  }, [low, high]);
  return shown;
}

/** From one price to another, a line each, the figures under one another: as large as the words' room is wide. */
export function PriceRange({ range }: { range: MarketRange }) {
  const { low, high } = useCounted(range);
  return (
    <p aria-hidden className={css.range}>
      <span>
        <small>từ</small> {formatNumber(low)}
      </span>{" "}
      <span>
        <small>đến</small> {formatNumber(high)}
      </span>
    </p>
  );
}
