import { cn } from "@/lib/cn";
import { onTone } from "@/constants/tones";
import { MATERIALS, STOCK_GROUNDS } from "@/content/pages/materials";

import { DEEP, FRONT, FRONTS, PRINT } from "./materials/print-paths";
import { PrintRun } from "./materials/print-run";
import press from "./materials/print-run.module.css";
import css from "./materials/stocks.module.css";
import { WhiteStars } from "./materials/white-stars";
import { openingTitle } from "./opening";
import { PageEnding } from "./page-ending";

import type { CSSProperties } from "react";

/** Words on the outer fields keep to the edges of the page's column. */
const EDGES = ["pl-(--edge) pr-(--gutter)", "px-(--gutter)", "pl-(--gutter) pr-(--edge)"] as const;
const ON_TOP = "relative z-30";

/** The print's paths, drawn once and laid on every stock from here (print-run.tsx). */
function Plates() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        {Object.entries(PRINT).map(([name, path]) => (
          <g key={name} id={`print-${name}`}>
            {Array.from({ length: FRONTS }, (_, i) =>
              i === 0 ? (
                <path key={i} id={`front-${name}`} d={path} fillRule="evenodd" />
              ) : (
                <use key={i} href={`#front-${name}`} x={i * FRONT} />
              ),
            )}
          </g>
        ))}
      </defs>
    </svg>
  );
}

const Stocks = ({ className }: { className?: string | undefined }) => (
  <div aria-hidden="true" className={className}>
    <div className={css["on-board"]} />
    <div className={css["on-kraft"]} />
    <div className={css["on-film"]} />
  </div>
);

/** The materials page: one ink on three stocks, then what white is on each. */
export function MaterialsPage() {
  const { title, summary, inks, stocks } = MATERIALS;
  return (
    <div {...onTone("kraft")} className={cn(css.page, "bg-bg-surface text-ink-primary")}>
      <Plates />
      <div className="relative isolate">
        <Stocks className={css.ground} />
        <header
          id={inks.id}
          data-stop=""
          className={cn(css.fields, press.opening, "scroll-mt-[var(--header-h)]")}
          style={{ "--deep": DEEP / FRONT, "--fronts": FRONTS } as CSSProperties}
        >
          <h1 className={cn(openingTitle, ON_TOP, EDGES[0], "self-center")}>{title}</h1>
          <p className={cn("text-section self-center text-balance", ON_TOP, EDGES[1])}>
            {summary.map((phrase) => (
              <span key={phrase} className="xl:block xl:whitespace-nowrap">
                {phrase}{" "}
              </span>
            ))}
          </p>
          <PrintRun className={cn("relative z-10 min-w-0 pt-7", EDGES[2])} />
          <ul
            id={stocks.id}
            aria-label={stocks.title}
            className={cn(css.fields, ON_TOP, "col-span-3 pt-4 pb-7")}
          >
            {STOCK_GROUNDS.map((ground, index) => (
              <li key={ground.code} className={EDGES[index]}>
                <h2 className="heading-page text-sub sm:text-section">{ground.name}</h2>
                <p className="text-support font-semibold">{ground.goods}</p>
                <p className="text-support mt-1 text-pretty">{ground.text}</p>
              </li>
            ))}
          </ul>
        </header>
        <WhiteStars edges={EDGES} />
        <Stocks className={css.skin} />
      </div>
      <div {...onTone("white")} className="bg-bg-surface text-ink-primary">
        <PageEnding from="materials" />
      </div>
    </div>
  );
}
