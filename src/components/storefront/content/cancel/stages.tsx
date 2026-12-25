import { Fragment, type ReactNode } from "react";

import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { CANCELLATION } from "@/content/pages/cancellation";

import { openingHeight, openingTitle } from "../opening";
import { contentContainer } from "../page-frame";
import { hills } from "../hills";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";
import css from "./stages.module.css";

/**
 * The edge the ink comes in with: the hills of the cup's print, run down the sheet, 5 by 45 units. A stretch of them
 * where no line is thinner than a pixel; the last unit is solid ink, and the field's own ground begins behind it.
 */
const front = hills({
  turnAt: (y) => -1.4 + (3.4 * y) / 45,
  rise: 6,
  foot: 4.2,
  upright: true,
});

/**
 * The window is the sheet of an order. Production runs over it from left to right: where it is still bare, stopping
 * costs nothing; where the visitor's ink lies, we have to agree; where it ends in black, the goods are on the road. All
 * three answers can be read at any time, and the stage picked is given the room.
 */
export function Stages() {
  const { title, key } = CANCELLATION;
  const [free, agreed, gone] = key.items;
  if (!free || !agreed || !gone) return null;
  return (
    <header
      id={key.id}
      data-stop=""
      {...onTone("paper")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div className={contentContainer}>
        <div className={cn(css.sheet, openingHeight)}>
          <h1 className={cn(openingTitle, css.title)}>{title}</h1>
          <fieldset className="contents">
            <legend className={cn(css.question, "text-lead")}>{key.title}</legend>
            <Stage n={1} {...free} />
            {/* The words of the later stages stand on the bare sheet before the ink has run over them. */}
            <div aria-hidden="true" inert className={cn(css.over, css.bare, css.ink)}>
              <Stage bare n={2} {...agreed} foot={key.foot} />
            </div>
            <div aria-hidden="true" inert className={cn(css.over, css.bare, css.end)}>
              <Stage bare n={3} {...gone} />
            </div>
            <Over tone="tried" className={css.ink}>
              <svg
                aria-hidden="true"
                viewBox="0 0 5 45"
                preserveAspectRatio="none"
                className={css.front}
              >
                <path fill="var(--tried-ink)" d={front.ink(0, 45, 5)} />
                <path fill="var(--tried-second)" d={front.second(0, 45)} />
              </svg>
              <Stage n={2} {...agreed} foot={key.foot} />
            </Over>
            <Over tone="night" className={cn(css.end, css.last)}>
              <Stage n={3} {...gone} />
            </Over>
          </fieldset>
        </div>
      </div>
    </header>
  );
}

/** A ground that lies over the sheet from its own edge to the end of the window. */
function Over({
  tone,
  className,
  children,
}: {
  tone: "tried" | "night";
  className: string | undefined;
  children: ReactNode;
}) {
  return (
    <div
      {...onTone(tone)}
      className={cn(css.over, css.runs, "bg-bg-surface text-ink-primary", className)}
    >
      {children}
    </div>
  );
}

interface StageProps {
  n: 1 | 2 | 3;
  label: string;
  /** Large or small, the answer breaks where its text does. */
  value: string;
  note?: string;
  foot?: string | undefined;
  /** Only the words, for the sheet before it is printed. */
  bare?: boolean;
}

function Stage({ n, label, value, note, foot, bare }: StageProps) {
  const id = `giai-doan-${n}`;
  return (
    <div className={css.stage} data-stage={n}>
      {foot ? (
        <p className={cn(css.foot, "text-support")}>
          <Unbroken text={foot} />
        </p>
      ) : null}
      {bare ? null : (
        <input
          type="radio"
          name="giai-doan"
          id={id}
          value={n}
          defaultChecked={n === 1}
          aria-describedby={`${id}-dap ${id}-ghi`}
          className={css.ring}
        />
      )}
      <label htmlFor={bare ? undefined : id} className={cn(css.label, "text-sub font-semibold")}>
        <span className={css.words}>
          <Unbroken text={label} />
        </span>
      </label>
      <p id={bare ? undefined : `${id}-dap`} className={cn(css.answer, "heading-page")}>
        {value.split("\n").map((line, index) => (
          <Fragment key={line}>
            {index > 0 ? (
              <>
                {" "}
                <br />
              </>
            ) : null}
            {line}
          </Fragment>
        ))}
      </p>
      <p id={bare ? undefined : `${id}-ghi`} className={cn(css.note, "text-read")}>
        <RichText text={note ?? ""} />
      </p>
    </div>
  );
}
