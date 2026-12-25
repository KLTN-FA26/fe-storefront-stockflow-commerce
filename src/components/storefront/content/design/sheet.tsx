import Image from "next/image";

import { PieceLight, PieceNames } from "../about/piece-names";
import { type Light, LIGHTS } from "./lights";
import { INKS, NAME } from "./print";
import { LINES, placed, VIEW, viewBox } from "./template";
import css from "./trial.module.css";

const drawing = { "aria-hidden": true, viewBox, className: css.drawing } as const;

const still = ({ path, places }: Light, fill: string) => (
  <path d={path} fill={fill} transform={placed(places[1])} />
);

/** The cup's wall laid flat, printed in the visitor's inks. What stands over its left front is a piece of its own. */
export function SheetPrint() {
  return (
    <>
      <Image
        src="/print/template-shadow.webp"
        alt=""
        width={790}
        height={441}
        loading="eager"
        sizes="65vw"
        className={css.shadow}
      />
      <svg {...drawing}>
        <path d={LINES.board} fill="var(--stock-white)" />
        <path d={INKS.first} fill="var(--tried-ink)" />
        <path d={INKS.second} fill="var(--tried-second)" />
        <PieceLight
          star={still(LIGHTS.star, "var(--stock-white)")}
          sun={still(LIGHTS.sun, "var(--tried-second)")}
        />
        <g fill="var(--tried-ink)">
          <PieceNames {...NAME}>
            <use href="#piece-name" />
          </PieceNames>
        </g>
      </svg>
    </>
  );
}

/** The lines a designer works to, over the print and whatever is moved on it. */
export function SheetLines() {
  return (
    <>
      <Image
        src="/print/template-shade.webp"
        alt=""
        width={Math.round(VIEW.wide * 2.5)}
        height={Math.round(VIEW.high * 2.5)}
        loading="eager"
        sizes="60vw"
        className={css.drawing}
      />
      <svg {...drawing}>
        <path d={LINES.seam} className={css.seam} />
        <path d={LINES.hatch} className={css.hatch} />
        <path d={LINES.print} className={css.print} />
        <path d={LINES.safe} className={css.safe} />
        {/* White dashes between dark ones: one of the two shows on every colour of the print. */}
        <path d={LINES.safe} className={css.dashes} />
      </svg>
    </>
  );
}
