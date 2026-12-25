"use client";

import Image from "next/image";
import { Fragment, type ReactNode } from "react";

import { onTone } from "@/constants/tones";
import { useHydrated } from "@/hooks/use-hydrated";

import { CUP_SAMPLE, CUP_SIZE } from "./cup-photo";
import css from "./journey.module.css";
import { OpeningScreen } from "./opening-screen";
import { Plate } from "./plate";
import { PriceAnchor } from "./price-anchor";
import { JOURNEY_SPAN } from "./reel";
import { StageRail } from "./stage-rail";
import { StageScreen } from "./stage-screen";
import { STAGES } from "./stages";
import { useFilm } from "./use-film";

/**
 * Sections 1 and 2 of the home page: the opening screen and the five stages of an order, told with photographs.
 * As served, for a visitor who asked for less motion and without WebGL, the screens are stacked and complete.
 * Otherwise they are laid over one another in a sticky stage and one camera goes from the counter to the dock
 * (reel.ts says where it stands and how it gets there, direct.ts what happens at each place).
 */
export function ImageJourney({
  children,
}: {
  /** The products, on the ground the journey ends at. */
  children: ReactNode;
}) {
  const { root, cup, printed, sheet, sampled, live, ink, name } = useFilm();
  const { style, ...words } = onTone("film");
  /** As served each paper has a screen of its own to tell of it: the film's one screen of both is given its words here. */
  const hydrated = useHydrated();
  return (
    <section
      ref={root}
      className={css.journey}
      {...words}
      style={style}
      data-journey=""
      data-head="film"
      data-fluid=""
      data-live={live ?? false}
      data-span={JOURNEY_SPAN}
      // The page's opening script (opening.ts) may have set it running already.
      suppressHydrationWarning
      aria-label="Từ thiết kế đến giao hàng"
    >
      <div className={css.stage}>
        <OpeningScreen />
        {/* The film: the blanks, the warehouse and the dock, drawn by one projector (film.ts). */}
        <div data-film aria-hidden className={css.film}>
          <canvas data-film-canvas className={css.filmCanvas} />
        </div>
        {STAGES.map((stage) => (
          <Fragment key={stage.id}>
            <StageScreen
              stage={hydrated || stage.words.length < 2 ? stage : { ...stage, words: [] }}
              ink={ink}
              name={name}
              live={live}
            />
            {/* Without the film the two papers are two screens, not one laid over the other. */}
            {!live && stage.words.length > 1
              ? stage.words.map((each) => (
                  <StageScreen
                    key={each.at}
                    stage={stage}
                    words={each}
                    ink={ink}
                    name={name}
                    live={live}
                  />
                ))
              : null}
          </Fragment>
        ))}
        <span data-brow aria-hidden className={css.brow} />
        {/* Before the products: the keyboard comes by here on its way to them. */}
        <StageRail />
        <div data-scene="shelf" className={css.scene}>
          <div className={css.ground}>
            <Plate id="P10" />
            <div data-shade className={css.shade} />
          </div>
          {children}
        </div>
        {/* The cup of the opening screen and the design stage; there its template comes off and stands beside it. */}
        <div data-cup-layer className={css.cupLayer}>
          <div ref={cup} className={css.cup}>
            <span className={css.cupShadow} />
            <canvas
              ref={printed}
              {...CUP_SIZE}
              role="img"
              aria-label="Ly giấy in tên thương hiệu của Quý khách"
            />
            {sampled ? (
              <Image
                src={CUP_SAMPLE}
                alt=""
                {...CUP_SIZE}
                loading="eager"
                // Light enough as it is, and to look like the canvas it was saved from.
                unoptimized
                className={css.sample}
              />
            ) : null}
          </div>
        </div>
        <canvas ref={sheet} data-piece aria-hidden className={css.sheet} />
        <div data-veil aria-hidden className={css.veil} />
      </div>
      <PriceAnchor live={live} />
      {/* Where the picked ink fills the window the header stands on it too. */}
      <div data-head="tried" aria-hidden className={css.end} />
    </section>
  );
}
