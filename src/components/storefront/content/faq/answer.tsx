import { ArrowRight } from "lucide-react";

import { onTone, type Tone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { emsOf, isStacked } from "../../ems";
import { IntentLink } from "../../intent-link";
import { RichText } from "../rich-text";
import { Unbroken, withUnits } from "../unbroken";

import css from "./answer.module.css";

import type { FaqItem } from "@/content/pages/faq";
import type { CSSProperties } from "react";

/** What `heading-page` takes from between two letters. */
const TRACKING = 0.015;
const wideOf = (line: string) => emsOf(line) - TRACKING * line.length;

/** In the page's unit: a short point is set larger than a long one, so that each of them takes about as much of the field. */
const sizeOf = (point: string) => Math.min(3.2, Math.max(2.2, Math.sqrt(150 / wideOf(point))));

/**
 * One answer on the ink of the page that settles it: the question small, the figure as wide as the field, the rest at
 * the size of a text. The link leads on into that page, which grows out of this very field (shell/passage.tsx).
 */
export function Answer({ item, tone }: { item: FaqItem; tone: Tone }) {
  const { q, before, figure, point, a, link } = item;
  return (
    <div
      data-passage-field=""
      {...onTone(tone)}
      className={cn("bg-bg-surface text-ink-primary", css.field)}
    >
      <div className={css.words}>
        {/* The region has its name from the question itself. */}
        <p aria-hidden="true" className={cn("text-sub font-semibold", css.asked)}>
          {q}
        </p>
        <p>
          {before ? <span className="text-section block text-balance">{before} </span> : null}
          {figure ? (
            <strong
              data-hangs={/[gjpqy,]/.test(figure.at(-1) ?? "") ? "" : undefined}
              data-stacked={before && isStacked(figure[0] ?? "") ? "" : undefined}
              className={cn("heading-page block", css.figure)}
              style={{ "--wide": Math.max(...figure.map(wideOf)).toFixed(2) } as CSSProperties}
            >
              {figure.map((line) => (
                <span key={line} className="block whitespace-nowrap">
                  {line}{" "}
                </span>
              ))}
            </strong>
          ) : null}
          <span
            className={cn("block", figure ? "text-section text-pretty" : css.statement)}
            style={figure ? undefined : ({ "--size": sizeOf(point).toFixed(2) } as CSSProperties)}
          >
            <Unbroken text={withUnits(point)} />
          </span>
        </p>
        <p className="text-read text-pretty">
          <RichText text={a} />
        </p>
        <IntentLink
          href={link.href}
          data-passage=""
          className={cn("group/on text-sub font-semibold", css.on)}
        >
          <span className="underline decoration-1 underline-offset-[0.24em] group-hover/on:decoration-2">
            {link.label}
          </span>{" "}
          <ArrowRight
            aria-hidden="true"
            strokeWidth={2}
            className="inline-block size-[1.1em] align-[-0.15em] transition-transform duration-300 group-hover/on:translate-x-1 group-focus-visible/on:translate-x-1"
          />
        </IntentLink>
      </div>
    </div>
  );
}
