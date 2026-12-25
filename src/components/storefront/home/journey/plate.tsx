import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/cn";

import { LANDING_ASSETS, type LandingAssetId } from "../data/landing-assets";
import css from "./journey.module.css";
import type { Shot } from "./papers";

/**
 * The picture behind a screen and whatever stands in it. The box keeps the photograph's 16:9 shape and covers the
 * screen, so a thing placed in shares of the box stays on the same spot of the photograph at any window size, and
 * moves with it when the timeline pushes in. What is printed on things in the photograph (`under`) lies right over it.
 */
export function Plate({
  id,
  under,
  lens,
  children,
}: {
  id: LandingAssetId;
  under?: ReactNode;
  /** The picture is looked at through a lens that moves over it (`SHOTS`), from here on, not just pushed in. */
  lens?: Shot | undefined;
  children?: ReactNode;
}) {
  const { src, width, height } = LANDING_ASSETS[id];
  const photo = (
    <Image
      src={src}
      alt=""
      width={width}
      height={height}
      sizes="100vw"
      // The desk the lens comes near to is looked at larger than the window, and is light enough to go out as it is.
      unoptimized={Boolean(lens)}
      className={cn(css.plate, lens && css.desk)}
      {...(id === "P0" ? ({ loading: "eager", fetchPriority: "high" } as const) : {})}
    />
  );
  return (
    <div data-frame className={css.plateFrame}>
      {lens ? (
        <div data-tilt className={css.tilt}>
          <div
            data-lens
            className={css.plateBox}
            style={
              {
                "--fx": lens.fx,
                "--fy": lens.fy,
                "--s": lens.s,
                "--cx": lens.cx,
                "--cy": lens.cy,
                "--fit": lens.fit,
              } as CSSProperties
            }
          >
            {photo}
            {children}
          </div>
        </div>
      ) : (
        <div data-plate className={css.plateBox}>
          {photo}
          {id === "P1" ? <span aria-hidden className={css.below} /> : null}
          {under}
          {children}
        </div>
      )}
    </div>
  );
}
