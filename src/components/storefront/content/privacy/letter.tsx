"use client";

import { useEffect, useRef, useState } from "react";

import { DEFAULT_NAME, INKS } from "@/components/storefront/home/cup-demo-artwork";
import { forget, tryPrint, useTriedPrint } from "@/components/storefront/home/tried-print";
import { onTone } from "@/constants/tones";
import { PRIVACY } from "@/content/pages/privacy";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { cta } from "../../cta";

import { InkOnPaper } from "./ink-on-paper";
import css from "./letter.module.css";
import { NameOnPaper, sizeOf } from "./name-on-paper";

const { letter } = PRIVACY;
/** The two bars are over their words by then (letter.module.css). */
const COVERED = 1100;

/** What the visitor had erased. The places keep their measures, so that nothing moves. */
interface Erased {
  from: "ink" | "name";
  /** The words themselves, only until the bars are over them: from then on this page does not hold them either. */
  under: { name: string; ink: string } | null;
  name: { width: number; size: string } | undefined;
  ink: number;
}

/**
 * What this browser keeps of the visitor, read out to them: the name they typed, on paper and in the ink they picked.
 * The button erases both for good, here and on every page (`forget`), and a black bar runs over what was there.
 */
export function Letter() {
  const tried = useTriedPrint();
  const hydrated = useHydrated();
  // As typed here: the site's own name is one a visitor may type, and is no reason to empty the field under their hands.
  const [typed, setTyped] = useState<string | null>(null);
  const [erased, setErased] = useState<Erased | null>(null);
  const [spoken, setSpoken] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const inkWord = useRef<HTMLSpanElement>(null);

  const kept = {
    name: typed ?? (tried.name === DEFAULT_NAME ? "" : tried.name),
    ink: tried.ink,
  };
  const now = kept.name.trim() ? "name" : kept.ink === INKS[0]!.name ? "none" : "ink";
  const state = erased ? (erased.under ? erased.from : "gone") : now;
  const shown = erased ? (erased.under ?? { name: "", ink: "" }) : kept;
  const said = letter[state];
  // The server cannot know what another page has left in this tab: until React does, nothing is said in its place.
  const unread = !hydrated && "[[data-tried=own]_&]:invisible";

  useEffect(() => {
    if (!erased?.under) return;
    const timer = window.setTimeout(() => {
      setSpoken(letter.spoken[erased.from]);
      if (erased.from === "name") {
        setErased({ ...erased, under: null });
        return;
      }
      // An ink alone leaves no name behind to say anything of: the letter starts over, and its button is gone.
      setErased(null);
      field.current?.focus({ preventScroll: true });
    }, COVERED);
    return () => window.clearTimeout(timer);
  }, [erased]);

  function type(name: string) {
    setTyped(name);
    setSpoken("");
    // Left empty, the products on the other pages carry the sample's name again.
    tryPrint({ name: name.trim() ? name : DEFAULT_NAME });
  }

  function press() {
    if (erased?.under || state === "none") return;
    if (state === "gone") {
      setErased(null);
      field.current?.focus();
      return;
    }
    setErased({
      from: state,
      under: kept,
      name:
        state === "name"
          ? { width: field.current?.parentElement?.offsetWidth ?? 0, size: sizeOf(kept.name) }
          : undefined,
      ink: inkWord.current?.offsetWidth ?? 0,
    });
    setTyped(null);
    forget();
  }

  return (
    <div className="text-chapter text-pretty">
      <p className={cn(css.says, unread)}>{said.says}</p>
      <div {...onTone("paper")} className={cn("text-ink-primary", css.strip)}>
        <NameOnPaper
          ref={field}
          name={shown.name}
          ink={shown.ink}
          bar={erased?.name}
          still={!hydrated || erased !== null}
          onType={type}
          className={unread}
        />
        {state === "none" ? null : (
          <button
            type="button"
            className={cn(cta({ size: "screen" }), "relative", unread)}
            onClick={press}
          >
            {letter.actions[state]}
          </button>
        )}
      </div>
      <p className={cn(css.then, unread)}>
        {said.ink ? (
          <>
            {said.ink} <InkOnPaper ref={inkWord} ink={shown.ink} bar={erased?.ink} />.{" "}
          </>
        ) : null}
        {said.then}
      </p>
      <p role="status" className="sr-only">
        {spoken}
      </p>
    </div>
  );
}
