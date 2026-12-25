import css from "./first-paint.module.css";

/** Two boxes, a border and a word: what stands inside every rounded clip of the site. */
function Things({ lines = false }: { lines?: boolean }) {
  return (
    <>
      <i className={css.box} />
      <i className={css.soft} />
      <i className={css.frame} />
      <span className={css.word}>Ag</span>
      {lines ? (
        <svg viewBox="0 0 300 18" className={css.lines}>
          <path d="M1 1C9 2 9 9 20 17" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M2 14L12 3L19 15Z" fill="currentColor" />
          <path d="M1 1L290 2L150 6L292 16L3 15L120 8Z" fill="currentColor" />
        </svg>
      ) : null}
    </>
  );
}

/**
 * One small sample of every kind of drawing the pages use, painted with the first screen, under the header where nobody
 * sees it. A browser builds the graphics program of a kind the first time that kind is painted, 60 to 250 ms each: met
 * in mid-scroll it froze the page on a first visit, met here it is over before the hand is on the wheel. A sample has
 * to be really painted, so none is hidden or see-through. Measured with Chrome's `gpu.dawn` trace: a new kind of paint
 * on a page (a gradient, a filter, a clip) needs its sample here or shows up there while scrolling.
 */
export function FirstPaint() {
  return (
    <>
      <div aria-hidden="true" inert className={css.patch}>
        <div className={css.clip}>
          <Things lines />
        </div>
        <div className={css.clip} data-own="">
          <Things />
        </div>
        <div className={css.clip} data-own="" data-wide="">
          <Things lines />
        </div>
        {["hatch", "mixed", "shade", "glow", "cast", "plain"].map((kind) => (
          <i key={kind} className={css[kind]} />
        ))}
        {["plain", "hatch", "shade"].map((kind) => (
          <i key={kind} data-own="" className={css[kind]} />
        ))}
        <i className={css.half}>a</i>
        <svg viewBox="0 0 14 14" className={css.shape}>
          <path d="M1 1L12 3L11 12L3 10Z" fill="currentColor" />
          <path d="M1 12C4 2 9 2 13 12" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </div>
      <i aria-hidden="true" inert className={css.large}>
        8
      </i>
      <i aria-hidden="true" inert data-own="" className={css.large}>
        8
        <svg viewBox="0 0 300 18">
          <path d="M1 1L290 2L150 6L292 16L3 15L120 8Z" fill="currentColor" />
        </svg>
      </i>
    </>
  );
}
