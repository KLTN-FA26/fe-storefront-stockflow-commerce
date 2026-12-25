import { MATERIALS, STOCK_GROUNDS } from "@/content/pages/materials";
import { cn } from "@/lib/cn";

import { UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";
import { starPath } from "./print-paths";
import stocks from "./stocks.module.css";
import css from "./white-stars.module.css";

const FIELDS = [stocks["on-board"], stocks["on-kraft"], stocks["on-film"]];
/** What a word left out of the ink, or printed white, looks like on each stock. */
const WORDS = ["text-stock-white", "text-stock-kraft", "text-stock-white"];
const STAR = starPath(0, 0, 100);
const star = { viewBox: "-74 -100 148 255", className: css.star, "aria-hidden": true } as const;

/**
 * What white is on each stock: the print's star, as large as it goes, left out of one flat ink. On plastic it stands
 * there before the ink comes, because it has to be printed. Under the ink the stocks lie bare, so that each star can
 * be held against its own.
 */
export function WhiteStars({ edges }: { edges: readonly string[] }) {
  const { id, title, note } = MATERIALS.white;
  return (
    <section
      id={id}
      data-stop=""
      data-head="tried"
      aria-labelledby={`${id}-title`}
      className={cn(
        css["white-screen"],
        "page-screen relative grid scroll-mt-[var(--header-h)] grid-rows-[1fr_auto]",
      )}
    >
      <h2 id={`${id}-title`} className="sr-only">
        {title}
      </h2>
      <div className={css.sky}>
        <div className={cn(stocks.field, stocks["on-film"])}>
          <svg {...star}>
            <path d={starPath(0, 0, 100.6)} className={stocks.white} />
          </svg>
        </div>
        <div aria-hidden="true" className={css.run}>
          <div className={css.still}>
            {FIELDS.map((field) => (
              <div key={field} className={cn(stocks.field, field)}>
                <svg {...star}>
                  <g className={stocks.inks}>
                    <path
                      d={`M-600-400H600V700H-600Z${STAR}`}
                      fillRule="evenodd"
                      className={stocks.first}
                    />
                  </g>
                </svg>
              </div>
            ))}
          </div>
        </div>
        <div className={cn(stocks.fields, "relative pb-6")}>
          {STOCK_GROUNDS.map((ground, index) => (
            <p
              key={ground.code}
              className={cn(
                "heading-page text-support sm:text-section text-balance",
                edges[index],
                WORDS[index],
              )}
            >
              {ground.white}
            </p>
          ))}
        </div>
      </div>
      <div className={cn(stocks.fields, css.foot, "relative z-30 gap-y-3 pt-5 pb-4")}>
        {STOCK_GROUNDS.map(({ code, how }, index) => (
          <p key={code} className={cn("text-support text-pretty", edges[index])}>
            <RichText text={how} />
          </p>
        ))}
        <p className={cn("text-note", edges[0])}>{note}</p>
        <UpdatedLine
          date={MATERIALS.updated}
          className={cn("col-start-3 text-inherit", edges[2])}
        />
      </div>
    </section>
  );
}
