import { onTone } from "@/constants/tones";
import { RETURNS, type ReturnFault } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { ProductFigure } from "../product-figure";
import { ContentLink } from "../rich-text";
import css from "./faults.module.css";

/** The same cup, each time with the one thing that went wrong: that is all that differs between them. */
function Fault({ code }: { code: ReturnFault }) {
  if (code === "WRONG_ITEM") return <ProductFigure code="CUP_PP" alt="" className={cn(css.cup)} />;
  return (
    <ProductFigure
      code="CUP_KRAFT"
      alt=""
      className={cn(css.cup)}
      damage={code === "DAMAGED" ? "dented" : "slipped"}
    />
  );
}

/** The corners of a carton as the stacks further down show it, and the edges one sees. */
const A = [1, 149] as const;
const B = [125, 168] as const;
const C = [125, 52] as const;
const D = [1, 35] as const;
const E = [199, 126] as const;
const F = [199, 15] as const;
const G = [80, 1] as const;
const EDGES = [
  [A, B],
  [B, C],
  [C, D],
  [D, A],
  [B, E],
  [E, F],
  [F, C],
  [D, G],
  [G, F],
] as const;

/** The place of a carton that did not come: its edges, dashed so that two half dashes meet at every corner. */
function MissingCarton() {
  return (
    <svg viewBox="0 0 200 169" aria-hidden="true" className={cn("overflow-visible", css.carton)}>
      {EDGES.map(([from, to], index) => {
        const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
        const dash = long / Math.round(long / 9);
        return (
          <line
            key={index}
            x1={from[0]}
            y1={from[1]}
            x2={to[0]}
            y2={to[1]}
            stroke="currentColor"
            strokeWidth="1.3"
            strokeDasharray={`${(dash * 0.6).toFixed(2)} ${(dash * 0.4).toFixed(2)}`}
            strokeDashoffset={(dash * 0.3).toFixed(2)}
          />
        );
      })}
    </svg>
  );
}

/** What may be returned, shown: a print that slipped, a crushed cup, another product. A missing carton stands apart. */
export function Faults() {
  const { id, title, note, items, missing } = RETURNS.faults;
  return (
    <section
      id={id}
      data-head="paper"
      aria-labelledby={`${id}-title`}
      {...onTone("paper")}
      className="bg-bg-surface text-ink-primary relative scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div className={cn("relative", css.scene)}>
        <div data-band="" className={cn("bg-bg-surface", css.edge)} />
        <div
          className={cn(
            contentContainer,
            "page-screen flex flex-col justify-between gap-y-8 pt-12",
          )}
        >
          <div className="flex items-baseline justify-between gap-x-10">
            <h2 id={`${id}-title`} className="heading-page text-chapter">
              {title}
            </h2>
            <p className="text-lead">{note}</p>
          </div>
          <ul className={css.places}>
            {items.map(({ code, name }) => (
              <li key={code} className={css.place}>
                <Fault code={code} />
                <p className={cn("heading-page text-section text-stock-paper", css.name)}>{name}</p>
              </li>
            ))}
            <li className={cn(css.place, "justify-self-end")}>
              <MissingCarton />
              <div className={cn("text-stock-paper", css.name)}>
                <p className="heading-page text-section">{missing.name}</p>
                <p className="text-support mt-1">
                  <ContentLink href={missing.href} plain>
                    {missing.label}
                  </ContentLink>
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
